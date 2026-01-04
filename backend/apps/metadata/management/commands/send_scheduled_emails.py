"""
Management command to send scheduled emails
Run this command periodically with cron
"""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from apps.metadata.models import EmailTemplate, EmailLog, SMTPSettings
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.utils import formatdate, make_msgid
import re


class Command(BaseCommand):
    help = 'Send scheduled emails that are due'

    def handle(self, *args, **options):
        now = timezone.now()
        
        # Get all active scheduled emails that are due
        due_emails = EmailTemplate.objects.filter(
            is_active=True,
            schedule_type='recurring',
            next_send_date__lte=now
        )

        self.stdout.write(f"Checking scheduled emails at {now}")
        self.stdout.write(f"Found {due_emails.count()} email(s) to send")

        for template in due_emails:
            self.stdout.write(f"\nProcessing: {template.name}")
            success = self.send_email(template)
            
            if success:
                # Update next send date based on interval
                self.update_next_send_date(template)
                self.stdout.write(self.style.SUCCESS(f"✓ Sent: {template.name}"))
            else:
                self.stdout.write(self.style.ERROR(f"✗ Failed: {template.name}"))

        self.stdout.write(self.style.SUCCESS(f"\nCompleted! Processed {due_emails.count()} emails"))

    def send_email(self, template):
        """Send email using SMTP settings"""
        try:
            smtp_settings = SMTPSettings.load()
            
            if not smtp_settings.is_active:
                self.stdout.write(self.style.WARNING("SMTP is not active"))
                return False

            # Create email log
            email_log = EmailLog.objects.create(
                template=template,
                recipients=template.recipients,
                cc_recipients=template.cc_recipients,
                subject=template.subject,
                body=template.body,
                status='pending'
            )

            # Clean SMTP credentials
            smtp_host = smtp_settings.smtp_host.strip().encode('ascii', 'ignore').decode('ascii')
            smtp_username = smtp_settings.smtp_username.strip().encode('ascii', 'ignore').decode('ascii')
            smtp_password = smtp_settings.smtp_password.strip().encode('ascii', 'ignore').decode('ascii')

            # Create message
            msg = MIMEMultipart('alternative')
            msg['Subject'] = template.subject
            msg['From'] = f"{smtp_settings.from_name} <{smtp_settings.from_email}>" if smtp_settings.from_name else smtp_settings.from_email
            msg['To'] = ', '.join(template.recipients)
            if template.cc_recipients:
                msg['Cc'] = ', '.join(template.cc_recipients)

            # Add headers
            msg['Date'] = formatdate(localtime=True)
            msg['Message-ID'] = make_msgid(domain=smtp_settings.from_email.split('@')[1])
            msg['Reply-To'] = smtp_settings.from_email
            msg['X-Mailer'] = 'MegaYapi Scheduled Email System'

            # Create plain text version
            text_body = re.sub('<[^<]+?>', '', template.body)
            text_body = re.sub(r'\s+', ' ', text_body).strip()

            # Attach both versions
            text_part = MIMEText(text_body, 'plain', 'utf-8')
            html_part = MIMEText(template.body, 'html', 'utf-8')
            msg.attach(text_part)
            msg.attach(html_part)

            # Connect and send
            if smtp_settings.use_ssl:
                server = smtplib.SMTP_SSL(smtp_host, smtp_settings.smtp_port, timeout=30)
            else:
                server = smtplib.SMTP(smtp_host, smtp_settings.smtp_port, timeout=30)
                if smtp_settings.use_tls:
                    server.starttls()

            server.login(smtp_username, smtp_password)
            all_recipients = template.recipients + template.cc_recipients
            server.sendmail(smtp_settings.from_email, all_recipients, msg.as_string())
            server.quit()

            # Update log
            email_log.status = 'success'
            email_log.save()

            return True

        except Exception as e:
            self.stdout.write(self.style.ERROR(f"Error: {str(e)}"))
            if 'email_log' in locals():
                email_log.status = 'failed'
                email_log.error_message = str(e)
                email_log.save()
            return False

    def update_next_send_date(self, template):
        """Calculate and update next send date based on interval"""
        now = timezone.now()
        
        if template.schedule_interval == 'hourly':
            next_date = now + timedelta(hours=1)
        elif template.schedule_interval == 'daily':
            next_date = now + timedelta(days=1)
        elif template.schedule_interval == 'weekly':
            next_date = now + timedelta(weeks=1)
        elif template.schedule_interval == 'monthly':
            next_date = now + timedelta(days=30)  # Approximate
        else:
            next_date = now + timedelta(days=1)  # Default to daily

        template.next_send_date = next_date
        template.save(update_fields=['next_send_date'])
        
        self.stdout.write(f"  Next send: {next_date.strftime('%Y-%m-%d %H:%M:%S')}")
