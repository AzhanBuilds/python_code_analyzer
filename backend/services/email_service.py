from email.message import EmailMessage
import json
import logging
import ssl
import smtplib
import urllib.error
import urllib.request
from flask import current_app

logger = logging.getLogger(__name__)


def _build_reset_email_content(
    reset_link: str,
    display_name: str | None = None,
) -> tuple[str, str, str]:
    """Build subject, plain-text body, and HTML body for password reset emails."""
    greeting = f"Hello {display_name}," if display_name else "Hello,"
    subject = "Reset your Python Code Analyzer password"

    text_body = (
        f"{greeting}\n\n"
        "We received a request to reset the password for your Python Code Analyzer account.\n\n"
        "Click the link below to set a new password:\n"
        f"{reset_link}\n\n"
        "For your security, this password reset link is valid for a limited time and can only be used once.\n\n"
        "If you did not request a password reset, you can safely ignore this email.\n\n"
        "This is an automated email from Python Code Analyzer. Please do not reply.\n"
    )
    html_body = f"""\
<html>
  <body style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6;">
    <p>{greeting}</p>
    <p>We received a request to reset the password for your <strong>Python Code Analyzer</strong> account.</p>
    <p>
      <a href="{reset_link}"
         style="display:inline-block;padding:10px 18px;background:#059669;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;">
        Reset Password
      </a>
    </p>
    <p>For your security, this password reset link is valid for a limited time and can only be used once.</p>
    <p style="color:#64748b;font-size:12px;">If you did not request a password reset, you can safely ignore this email.</p>
    <p style="color:#64748b;font-size:12px;">This is an automated email from Python Code Analyzer. Please do not reply.</p>
  </body>
</html>
"""
    return subject, text_body, html_body


def _send_via_brevo(
    recipient_email: str,
    subject: str,
    text_body: str,
    html_body: str,
    display_name: str | None = None,
) -> bool:
    """
    Dispatch a transactional email using Brevo's HTTPS API (port 443).
    Suitable for hosting environments like Render Free that block outbound SMTP ports.
    Never logs API keys or reset tokens.
    """
    api_key = (current_app.config.get("BREVO_API_KEY") or "").strip()
    sender_email = (
        current_app.config.get("BREVO_SENDER_EMAIL")
        or current_app.config.get("SMTP_FROM_EMAIL")
        or current_app.config.get("MAIL_FROM")
        or ""
    ).strip()
    sender_name = (current_app.config.get("BREVO_SENDER_NAME") or "Python Code Analyzer").strip()
    api_url = (current_app.config.get("BREVO_API_URL") or "https://api.brevo.com/v3/smtp/email").strip()

    if not api_key:
        if current_app.config.get("TESTING"):
            return True
        logger.warning("Password reset email not sent because BREVO_API_KEY is not configured.")
        return False

    if not sender_email:
        logger.warning(
            "Password reset email not sent because BREVO_SENDER_EMAIL/SMTP_FROM_EMAIL is not configured."
        )
        return False

    recipient_obj = {"email": recipient_email}
    if display_name:
        recipient_obj["name"] = display_name

    payload = {
        "sender": {"name": sender_name, "email": sender_email},
        "to": [recipient_obj],
        "subject": subject,
        "htmlContent": html_body,
        "textContent": text_body,
    }

    req = urllib.request.Request(
        api_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "accept": "application/json",
            "content-type": "application/json",
            "api-key": api_key,
        },
        method="POST",
    )

    try:
        ssl_context = ssl.create_default_context()
        with urllib.request.urlopen(req, timeout=10, context=ssl_context) as resp:
            status_code = getattr(resp, "status", None) or resp.getcode()
            if 200 <= int(status_code) < 300:
                return True
            logger.warning("Brevo email delivery returned unexpected status: %s", status_code)
            return False
    except urllib.error.HTTPError as http_err:
        logger.warning("Brevo email delivery failed with HTTP status: %s", http_err.code)
        return False
    except urllib.error.URLError as url_err:
        logger.warning("Brevo email network error: %s", type(url_err.reason).__name__)
        return False
    except TimeoutError:
        logger.warning("Brevo email delivery timed out.")
        return False
    except Exception as err:
        logger.warning("Unexpected error during Brevo email delivery: %s", type(err).__name__)
        return False


def _send_via_smtp(
    recipient_email: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> bool:
    """Dispatch a password reset email using configured SMTP server."""
    smtp_host = current_app.config.get("SMTP_HOST", "").strip()
    smtp_port = int(current_app.config.get("SMTP_PORT", 587))
    smtp_username = current_app.config.get("SMTP_USERNAME", "").strip()
    smtp_password = current_app.config.get("SMTP_PASSWORD", "")
    use_tls = bool(current_app.config.get("SMTP_USE_TLS", True))
    use_ssl = bool(current_app.config.get("SMTP_USE_SSL", False))
    mail_from = (
        current_app.config.get("SMTP_FROM_EMAIL", "").strip()
        or current_app.config.get("MAIL_FROM", "").strip()
        or smtp_username
    )

    if not smtp_host:
        if current_app.config.get("TESTING"):
            return True
        logger.warning(
            "Password reset email not sent because SMTP_HOST is not configured."
        )
        return False

    if not mail_from:
        logger.warning(
            "Password reset email not sent because SMTP_FROM_EMAIL/MAIL_FROM/SMTP_USERNAME is not configured."
        )
        return False

    # Normalize Gmail app passwords: 16-character alphanumeric passwords formatted with spaces
    clean_password = smtp_password.strip()
    if "gmail" in smtp_host.lower() and len(clean_password.replace(" ", "")) == 16:
        clean_password = clean_password.replace(" ", "")

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = mail_from
    msg["To"] = recipient_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    try:
        if use_ssl:
            with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=10) as server:
                if smtp_username and clean_password:
                    server.login(smtp_username, clean_password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
                if use_tls:
                    server.starttls()
                if smtp_username and clean_password:
                    server.login(smtp_username, clean_password)
                server.send_message(msg)
        return True
    except smtplib.SMTPException as smtp_err:
        logger.warning("SMTP delivery failed: %s", type(smtp_err).__name__)
        return False
    except OSError as os_err:
        logger.warning("SMTP network connection failed: %s", type(os_err).__name__)
        return False
    except Exception as err:
        logger.warning("Unexpected error during email delivery: %s", type(err).__name__)
        return False


def send_password_reset_email(
    recipient_email: str,
    reset_link: str,
    expiry_minutes: int = 15,
    display_name: str | None = None,
) -> bool:
    """
    Send a password reset email via the configured provider ('smtp', 'brevo', or 'auto').

    Returns True if an email was dispatched (or skipped in TESTING mode), False otherwise.
    Never logs API keys, passwords, or reset tokens.
    """
    subject, text_body, html_body = _build_reset_email_content(
        reset_link=reset_link,
        display_name=display_name,
    )

    provider = (current_app.config.get("EMAIL_PROVIDER") or "smtp").strip().lower()
    if provider == "auto":
        provider = "brevo" if (current_app.config.get("BREVO_API_KEY") or "").strip() else "smtp"

    if provider == "brevo":
        return _send_via_brevo(
            recipient_email=recipient_email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
            display_name=display_name,
        )

    return _send_via_smtp(
        recipient_email=recipient_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )
