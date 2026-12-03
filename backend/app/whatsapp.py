"""wa.me message links (BE-35). No WhatsApp Business API (it costs money and gets numbers banned): free links that
open WhatsApp with the text filled in; the caretaker taps Send.

The wording lives in one dict so it is the same everywhere and can gain Kannada / Hindi later
(`organizations.whatsapp_language`); the MVP sends English. `{amount}` / `{outstanding}` are filled with
`format_inr`, which includes the ₹ sign.
"""

from datetime import date
from urllib.parse import quote

from app.config import get_settings
from app.money import format_inr

TEMPLATES = {
    "receipt": "Hi {first_name}, received {amount} ({method}) for {property}. Receipt: {receipt_url}",
    "reminder": "Hi {first_name}, rent of {outstanding} for {property} was due on {due_date}. Pay here: {invoice_url}",
    "reminder_upi": (
        "Hi {first_name}, rent of {outstanding} for {property} was due on {due_date}. "
        "Pay by UPI to {upi_id}, or scan the QR here: {invoice_url}"
    ),
    "invoice": "Hi {first_name}, your rent invoice {invoice_no} of {amount} is due on {due_date}: {invoice_url}",
    "settlement": "Hi {first_name}, your deposit settlement for {property}: {settlement_url}",
    "deposit_estimate": (
        "Hi {first_name}, your notice for {property} is recorded. Last day: {last_day}.\n\n"
        "Deposit return estimate\n"
        "Deposit paid: {deposit}\n"
        "- Exit deduction (agreed on Day 1): {exit_deduction}\n"
        "{damage_line}"
        "- Rent still to pay: {rent_due}\n"
        "= {result_label}: {result}\n\n"
        "Pay the rent on time and you get back {if_paid}. "
        "The final amount is confirmed when you move out, after the room check."
    ),
}
METHOD_LABELS = {"cash": "Cash", "upi": "UPI", "bank_transfer": "Bank transfer"}


def first_name(full_name: str) -> str:
    """First word of the full name."""
    return (full_name or "").strip().split(" ")[0] or "there"


def format_date(d: date) -> str:
    """5 Dec 2026: unambiguous for Indian readers (no 12/05 vs 05/12)."""
    return f"{d.day} {d:%b %Y}"


def document_url(public_token: str) -> str:
    """The public receipt / invoice / settlement page (FE-32) for a document's unguessable token."""
    return f"{get_settings().public_app_url.rstrip('/')}/receipt/{public_token}"


def wa_link(phone: str, text: str) -> str:
    """https://wa.me/91<10 digits>?text=<url-encoded>. Phones are stored as 10 digits."""
    return f"https://wa.me/91{phone}?text={quote(text, safe='')}"


def receipt_text(*, full_name: str, amount_paise: int, method: str, property_name: str, token: str) -> str:
    return TEMPLATES["receipt"].format(
        first_name=first_name(full_name),
        amount=format_inr(amount_paise),
        method=METHOD_LABELS.get(method, method),
        property=property_name,
        receipt_url=document_url(token),
    )


def reminder_text(
    *,
    full_name: str,
    outstanding_paise: int,
    property_name: str,
    due_date: date,
    token: str,
    upi_id: str | None = None,
) -> str:
    """The rent reminder. With the building's UPI ID the tenant can pay straight away; the link opens the bill page
    with a QR for everything they owe."""
    return TEMPLATES["reminder_upi" if upi_id else "reminder"].format(
        first_name=first_name(full_name),
        outstanding=format_inr(outstanding_paise),
        property=property_name,
        due_date=format_date(due_date),
        invoice_url=document_url(token),
        upi_id=upi_id,
    )


def invoice_text(*, full_name: str, invoice_no: str, amount_paise: int, due_date: date, token: str) -> str:
    return TEMPLATES["invoice"].format(
        first_name=first_name(full_name),
        invoice_no=invoice_no,
        amount=format_inr(amount_paise),
        due_date=format_date(due_date),
        invoice_url=document_url(token),
    )


def settlement_text(*, full_name: str, property_name: str, token: str) -> str:
    return TEMPLATES["settlement"].format(
        first_name=first_name(full_name), property=property_name, settlement_url=document_url(token)
    )


def deposit_estimate_text(
    *,
    full_name: str,
    property_name: str,
    last_day: date,
    deposit_paise: int,
    exit_deduction_paise: int,
    damage_paise: int,
    damage_note: str | None,
    rent_due_paise: int,
    estimated_refund_paise: int,
    refund_if_rent_paid_paise: int,
) -> str:
    damage_line = ""
    if damage_paise > 0:
        damage_line = f"- Damage{f' ({damage_note})' if damage_note else ''}: {format_inr(damage_paise)}\n"
    owes = estimated_refund_paise < 0
    return TEMPLATES["deposit_estimate"].format(
        first_name=first_name(full_name),
        property=property_name,
        last_day=format_date(last_day),
        deposit=format_inr(deposit_paise),
        exit_deduction=format_inr(exit_deduction_paise),
        damage_line=damage_line,
        rent_due=format_inr(rent_due_paise),
        result_label="You will still owe" if owes else "You get back",
        result=format_inr(abs(estimated_refund_paise)),
        if_paid=format_inr(max(0, refund_if_rent_paid_paise)),
    )


def deposit_estimate_link(*, phone: str, **fields) -> str:
    return wa_link(phone, deposit_estimate_text(**fields))


def receipt_link(*, phone: str, **fields) -> str:
    return wa_link(phone, receipt_text(**fields))


def reminder_link(*, phone: str, **fields) -> str:
    return wa_link(phone, reminder_text(**fields))


def invoice_link(*, phone: str, **fields) -> str:
    return wa_link(phone, invoice_text(**fields))


def settlement_link(*, phone: str, **fields) -> str:
    return wa_link(phone, settlement_text(**fields))
