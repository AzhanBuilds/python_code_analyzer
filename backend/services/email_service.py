from email.message import EmailMessage
import logging
import smtplib
from flask import current_app

logger = logging.getLogger(__name__)


def send_password_reset_email(
    recipient_email: str,
    reset_link: str,
    expiry_minutes: int = 15,
    display_name: str | None = None,
) -> bool:
    """
    Send a password reset email using SMTP settings from Flask config (env vars).

    Returns True if an email was dispatched (or skipped in TESTING mode), False if
    SMTP is not configured. Never logs or transmits plaintext passwords.
    """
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

    greeting = f"Hello {display_name}," if display_name else "Hello,"

    msg = EmailMessage()
    msg["Subject"] = "Reset your Python Code Analyzer password"
    msg["From"] = mail_from
    msg["To"] = recipient_email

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

