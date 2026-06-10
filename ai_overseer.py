# -*- coding: utf-8 -*-
"""
ai_overseer.py — ИИ-надзиратель за прибылью Izlom (OpenRouter).

Назначение
----------
Собирает финансовые метрики из sqlite-базы бота (таблицы `payments`,
`referrals`) и отправляет их в OpenRouter, который возвращает краткий
анализ и рекомендации: достаточно ли маржа, где утекает прибыль, какие
тарифы/цены стоит подкрутить. Маржа считается БЕЗ учёта казино-выплат
(они живут в отдельной БД мини-приложения) — как и просил владелец:
«ИИ следящий, чтобы прибыль была хорошая не учитывая выплаты».

Переменные окружения
--------------------
OPENROUTER_API_KEY   — ключ OpenRouter (без него работает офлайн-режим).
OPENROUTER_MODEL     — модель (по умолчанию `openai/gpt-4o-mini`).
OPENROUTER_REFERER   — необязательный HTTP-Referer для рейтинга OpenRouter.

Использование из bot.py
-----------------------
    from ai_overseer import run_overseer
    report = run_overseer(DB_PATH)          # строка с отчётом
    bot.send_message(admin_id, report)

Можно запускать по таймеру (threading.Timer) или по админ-команде.
Модуль самодостаточен и не импортирует bot.py (нет циклических связей).
"""

import os
import json
import sqlite3
import logging
from datetime import datetime, timezone

logger = logging.getLogger("ai_overseer")

try:
    import requests
except ImportError:  # pragma: no cover - requests есть в зависимостях бота
    requests = None

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.environ.get("OPENROUTER_MODEL", "openai/gpt-4o-mini")
OPENROUTER_REFERER = os.environ.get("OPENROUTER_REFERER", "https://izlomc.online")

# Целевая маржа, ниже которой ИИ должен бить тревогу (доля от выручки).
TARGET_MARGIN = float(os.environ.get("OVERSEER_TARGET_MARGIN", "0.6"))

_PAID_STATUSES = ("paid", "completed", "success", "succeeded")


def _q(conn, sql, params=()):
    try:
        cur = conn.execute(sql, params)
        row = cur.fetchone()
        return row[0] if row and row[0] is not None else 0
    except sqlite3.Error as exc:
        logger.warning("overseer query failed: %s", exc)
        return 0


def collect_metrics(db_path):
    """Снимает срез финансов из sqlite-базы бота.

    Возвращает dict с выручкой за 1/7/30 дней, суммой реферальных выплат,
    чистой прибылью и количеством платежей. Никогда не бросает исключение —
    при ошибке возвращает нули, чтобы надзиратель не падал.
    """
    metrics = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "revenue_1d": 0,
        "revenue_7d": 0,
        "revenue_30d": 0,
        "revenue_total": 0,
        "payments_30d": 0,
        "referral_payouts_30d": 0,
        "net_profit_30d": 0,
        "margin_30d": 0.0,
    }
    if not os.path.exists(db_path):
        logger.warning("overseer: db not found at %s", db_path)
        return metrics

    placeholders = ",".join("?" for _ in _PAID_STATUSES)
    try:
        conn = sqlite3.connect(db_path)
    except sqlite3.Error as exc:
        logger.warning("overseer: cannot open db: %s", exc)
        return metrics

    try:
        base = f"SELECT COALESCE(SUM(amount),0) FROM payments WHERE status IN ({placeholders})"
        metrics["revenue_total"] = _q(conn, base, _PAID_STATUSES)
        metrics["revenue_1d"] = _q(
            conn, base + " AND created_at >= datetime('now','-1 day')", _PAID_STATUSES
        )
        metrics["revenue_7d"] = _q(
            conn, base + " AND created_at >= datetime('now','-7 day')", _PAID_STATUSES
        )
        metrics["revenue_30d"] = _q(
            conn, base + " AND created_at >= datetime('now','-30 day')", _PAID_STATUSES
        )
        metrics["payments_30d"] = _q(
            conn,
            f"SELECT COUNT(*) FROM payments WHERE status IN ({placeholders})"
            " AND created_at >= datetime('now','-30 day')",
            _PAID_STATUSES,
        )
        metrics["referral_payouts_30d"] = _q(
            conn,
            "SELECT COALESCE(SUM(amount),0) FROM referrals"
            " WHERE created_at >= datetime('now','-30 day')",
        )
    finally:
        conn.close()

    net = metrics["revenue_30d"] - metrics["referral_payouts_30d"]
    metrics["net_profit_30d"] = net
    if metrics["revenue_30d"] > 0:
        metrics["margin_30d"] = round(net / metrics["revenue_30d"], 4)
    return metrics


def _format_offline(metrics):
    """Отчёт без обращения к ИИ (если нет ключа или сети)."""
    margin = metrics["margin_30d"]
    flag = "✅" if margin >= TARGET_MARGIN else "⚠️"
    lines = [
        "📊 *ИИ-надзиратель прибыли* (офлайн-режим)",
        f"Выручка за 24ч: *{metrics['revenue_1d']} ₽*",
        f"Выручка за 7д: *{metrics['revenue_7d']} ₽*",
        f"Выручка за 30д: *{metrics['revenue_30d']} ₽* ({metrics['payments_30d']} платежей)",
        f"Реф. выплаты 30д: *{metrics['referral_payouts_30d']} ₽*",
        f"Чистая прибыль 30д: *{metrics['net_profit_30d']} ₽*",
        f"{flag} Маржа 30д: *{margin * 100:.1f}%* (цель ≥ {TARGET_MARGIN * 100:.0f}%)",
    ]
    if margin < TARGET_MARGIN:
        lines.append("Рекомендация: маржа ниже цели — поднять тарифы или урезать реф-бонусы.")
    return "\n".join(lines)


def analyze(metrics, api_key=None, model=None, timeout=30):
    """Просит OpenRouter оценить метрики. При отсутствии ключа/сети — офлайн-отчёт."""
    api_key = api_key or OPENROUTER_API_KEY
    model = model or OPENROUTER_MODEL
    if not api_key or requests is None:
        return _format_offline(metrics)

    system = (
        "Ты — финансовый надзиратель Telegram-сервиса подписок Izlom. "
        "Твоя задача — следить, чтобы прибыль была хорошей. Маржу считай по "
        "выручке от подписок за вычетом реферальных выплат (казино-выплаты НЕ "
        "учитываются). Отвечай кратко по-русски: 1) вердикт (ОК/ТРЕВОГА), "
        "2) маржа и тренд, 3) 2-3 конкретные рекомендации по ценам/бонусам. "
        f"Целевая маржа ≥ {int(TARGET_MARGIN * 100)}%."
    )
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": json.dumps(metrics, ensure_ascii=False)},
        ],
        "max_tokens": 400,
        "temperature": 0.3,
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": OPENROUTER_REFERER,
        "X-Title": "Izlom Profit Overseer",
    }
    try:
        resp = requests.post(OPENROUTER_URL, headers=headers, json=payload, timeout=timeout)
        resp.raise_for_status()
        data = resp.json()
        text = data["choices"][0]["message"]["content"].strip()
        return "🤖 *ИИ-надзиратель прибыли*\n" + text
    except Exception as exc:  # noqa: BLE001 — никогда не валим бота из-за ИИ
        logger.warning("overseer: OpenRouter call failed: %s", exc)
        return _format_offline(metrics) + "\n\n_(ИИ недоступен, показан офлайн-расчёт)_"


def run_overseer(db_path, api_key=None, model=None):
    """Главная точка входа: собрать метрики и вернуть готовый текст-отчёт."""
    metrics = collect_metrics(db_path)
    return analyze(metrics, api_key=api_key, model=model)


if __name__ == "__main__":
    # Локальный смоук-тест на временной БД.
    import tempfile

    logging.basicConfig(level=logging.INFO)
    tmp = os.path.join(tempfile.gettempdir(), "overseer_smoke.db")
    if os.path.exists(tmp):
        os.remove(tmp)
    c = sqlite3.connect(tmp)
    c.execute(
        "CREATE TABLE payments (id INTEGER PRIMARY KEY, amount INTEGER, status TEXT,"
        " created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
    )
    c.execute("CREATE TABLE referrals (id INTEGER PRIMARY KEY, amount REAL,"
              " created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)")
    c.executemany(
        "INSERT INTO payments (amount, status) VALUES (?, ?)",
        [(300, "paid"), (150, "completed"), (90, "pending"), (450, "paid")],
    )
    c.execute("INSERT INTO referrals (amount) VALUES (120)")
    c.commit()
    c.close()
    print(run_overseer(tmp))
