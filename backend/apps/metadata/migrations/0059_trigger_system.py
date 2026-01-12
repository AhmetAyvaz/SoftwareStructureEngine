# Generated manually - Trigger System

from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0058_update_popup_trigger_fields'),
    ]

    operations = [
        # TriggerConfig Model
        migrations.CreateModel(
            name='TriggerConfig',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('trigger_name', models.CharField(db_index=True, help_text='Benzersiz tanımlayıcı', max_length=100, unique=True, verbose_name='Tetikleme Adı')),
                ('display_name', models.CharField(help_text='Kullanıcıya gösterilecek isim', max_length=200, verbose_name='Görünen Ad')),
                ('description', models.TextField(blank=True, verbose_name='Açıklama')),
                ('is_active', models.BooleanField(default=True, verbose_name='Aktif')),
                ('trigger_source', models.CharField(choices=[('integration_webhook', 'Integration Webhook'), ('table_change', 'Tablo Değişikliği'), ('periodic', 'Periyodik Kontrol'), ('manual', 'Manuel Tetikleme')], default='integration_webhook', max_length=30, verbose_name='Tetikleme Kaynağı')),
                ('trigger_logic', models.CharField(choices=[('if_conditions_met', 'Koşullar Sağlanırsa Tetikle'), ('if_conditions_fail', 'Koşullar Sağlanmazsa Tetikle')], default='if_conditions_fail', help_text='Koşullar sağlandığında mı yoksa sağlanmadığında mı tetiklensin', max_length=30, verbose_name='Tetikleme Mantığı')),
                ('priority', models.IntegerField(default=0, help_text='Yüksek öncelikli tetiklemeler önce çalışır', verbose_name='Öncelik')),
                ('max_triggers_per_minute', models.IntegerField(default=60, help_text='Rate limiting için maksimum tetikleme sayısı', verbose_name='Dakikada Max Tetikleme')),
                ('trigger_count', models.IntegerField(default=0, verbose_name='Toplam Tetikleme Sayısı')),
                ('last_triggered_at', models.DateTimeField(blank=True, null=True, verbose_name='Son Tetikleme')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('integration', models.ForeignKey(blank=True, help_text='Hangi entegrasyonu dinleyecek', null=True, on_delete=django.db.models.deletion.CASCADE, related_name='triggers', to='metadata.integrationconfig', verbose_name='Entegrasyon')),
            ],
            options={
                'verbose_name': 'Tetikleme',
                'verbose_name_plural': 'Tetiklemeler',
                'db_table': 'trigger_config',
                'ordering': ['-priority', '-created_at'],
            },
        ),

        # TriggerConditionGroup Model
        migrations.CreateModel(
            name='TriggerConditionGroup',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('group_type', models.CharField(choices=[('AND', 'Tümü Sağlanmalı (AND)'), ('OR', 'Herhangi Biri Sağlanmalı (OR)')], default='AND', max_length=3, verbose_name='Grup Tipi')),
                ('group_order', models.IntegerField(default=0, help_text='Parantez mantığı için öncelik', verbose_name='Grup Sırası')),
                ('config', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='condition_groups', to='metadata.triggerconfig', verbose_name='Tetikleme')),
            ],
            options={
                'verbose_name': 'Koşul Grubu',
                'verbose_name_plural': 'Koşul Grupları',
                'db_table': 'trigger_condition_group',
                'ordering': ['group_order'],
            },
        ),

        # TriggerCondition Model
        migrations.CreateModel(
            name='TriggerCondition',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('condition_order', models.IntegerField(default=0, verbose_name='Koşul Sırası')),
                ('condition_type', models.CharField(choices=[('field_comparison', 'Alan Karşılaştırma'), ('field_exists_in_table', 'Tabloda Var mı?'), ('field_not_exists_in_table', 'Tabloda Yok mu?'), ('field_regex', 'Regex Kontrolü'), ('custom_expression', 'Özel Expression')], max_length=30, verbose_name='Koşul Tipi')),
                ('payload_field_path', models.CharField(help_text='Örn: j, data.user.id, items.0.name', max_length=200, verbose_name='Payload Alan Yolu')),
                ('operator', models.CharField(blank=True, choices=[('equals', 'Eşittir (=)'), ('not_equals', 'Eşit Değil (!=)'), ('greater_than', 'Büyüktür (>)'), ('less_than', 'Küçüktür (<)'), ('contains', 'İçerir'), ('not_contains', 'İçermez'), ('starts_with', 'İle Başlar'), ('ends_with', 'İle Biter'), ('in_list', 'Listede Var'), ('not_in_list', 'Listede Yok'), ('is_null', 'Boş'), ('is_not_null', 'Dolu')], max_length=20, null=True, verbose_name='Operatör')),
                ('comparison_value', models.TextField(blank=True, null=True, verbose_name='Karşılaştırma Değeri')),
                ('check_table_column', models.CharField(blank=True, help_text='Kontrol edilecek kolon adı', max_length=100, null=True, verbose_name='Kontrol Kolonu')),
                ('regex_pattern', models.CharField(blank=True, max_length=500, null=True, verbose_name='Regex Pattern')),
                ('transform_before_check', models.CharField(blank=True, choices=[('trim', 'Boşlukları Temizle'), ('uppercase', 'Büyük Harfe Çevir'), ('lowercase', 'Küçük Harfe Çevir'), ('strip_special', 'Özel Karakterleri Kaldır')], max_length=50, null=True, verbose_name='Kontrol Öncesi Dönüşüm')),
                ('check_table', models.ForeignKey(blank=True, help_text='Kontrol edilecek tablo (wl, sg gibi)', null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='trigger_conditions', to='metadata.tablemetadata', verbose_name='Kontrol Tablosu')),
                ('group', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='conditions', to='metadata.triggerconditiongroup', verbose_name='Koşul Grubu')),
            ],
            options={
                'verbose_name': 'Koşul',
                'verbose_name_plural': 'Koşullar',
                'db_table': 'trigger_condition',
                'ordering': ['condition_order'],
            },
        ),

        # TriggerAction Model
        migrations.CreateModel(
            name='TriggerAction',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('action_type', models.CharField(choices=[('show_popup', 'Popup Göster'), ('send_email', 'Email Gönder'), ('send_sms', 'SMS Gönder'), ('log_message', 'Log Kaydet'), ('call_webhook', 'Webhook Çağır'), ('update_record', 'Kayıt Güncelle')], max_length=20, verbose_name='Aksiyon Tipi')),
                ('action_order', models.IntegerField(default=0, help_text='Hangi aksiyon önce çalışsın', verbose_name='Aksiyon Sırası')),
                ('popup_template', models.TextField(blank=True, help_text='Dinamik template: {j} kaçak giriş yaptı!', null=True, verbose_name='Popup Şablonu')),
                ('popup_title', models.CharField(blank=True, max_length=200, null=True, verbose_name='Popup Başlığı')),
                ('popup_auto_close', models.IntegerField(default=0, help_text='0 = otomatik kapanmaz', verbose_name='Otomatik Kapanma (sn)')),
                ('email_recipients', models.JSONField(blank=True, default=list, help_text="['admin@example.com']", verbose_name='Email Alıcıları')),
                ('email_subject', models.CharField(blank=True, max_length=200, null=True, verbose_name='Email Konusu')),
                ('email_body_template', models.TextField(blank=True, null=True, verbose_name='Email İçerik Şablonu')),
                ('sms_template', models.TextField(blank=True, null=True, verbose_name='SMS Şablonu')),
                ('sms_recipients', models.JSONField(blank=True, default=list, help_text="['+905551234567']", verbose_name='SMS Alıcıları')),
                ('log_level', models.CharField(choices=[('DEBUG', 'Debug'), ('INFO', 'Info'), ('WARNING', 'Warning'), ('ERROR', 'Error'), ('CRITICAL', 'Critical')], default='WARNING', max_length=10, verbose_name='Log Seviyesi')),
                ('log_message_template', models.TextField(blank=True, help_text='Kaçak giriş: {j}', null=True, verbose_name='Log Mesaj Şablonu')),
                ('webhook_url', models.URLField(blank=True, null=True, verbose_name='Webhook URL')),
                ('webhook_payload_template', models.JSONField(blank=True, null=True, verbose_name='Webhook Payload Şablonu')),
                ('config', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='actions', to='metadata.triggerconfig', verbose_name='Tetikleme')),
                ('email_template', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='trigger_actions', to='metadata.emailtemplate', verbose_name='Email Şablonu')),
            ],
            options={
                'verbose_name': 'Aksiyon',
                'verbose_name_plural': 'Aksiyonlar',
                'db_table': 'trigger_action',
                'ordering': ['action_order'],
            },
        ),

        # TriggerLog Model
        migrations.CreateModel(
            name='TriggerLog',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('triggered_at', models.DateTimeField(auto_now_add=True, verbose_name='Tetiklenme Zamanı')),
                ('payload', models.JSONField(help_text='Webhook\'tan gelen tam veri', verbose_name='Gelen Payload')),
                ('conditions_result', models.JSONField(help_text='Her koşulun sonucu', verbose_name='Koşul Sonuçları')),
                ('final_result', models.BooleanField(help_text='Tetiklendi mi?', verbose_name='Nihai Sonuç')),
                ('actions_taken', models.JSONField(default=list, help_text='Çalıştırılan aksiyonlar ve sonuçları', verbose_name='Alınan Aksiyonlar')),
                ('status', models.CharField(choices=[('success', 'Başarılı'), ('partial_success', 'Kısmi Başarı'), ('failed', 'Başarısız'), ('skipped', 'Atlandı')], max_length=20, verbose_name='Durum')),
                ('error_message', models.TextField(blank=True, null=True, verbose_name='Hata Mesajı')),
                ('execution_time_ms', models.IntegerField(help_text='Milisaniye cinsinden execution süresi', verbose_name='Çalışma Süresi (ms)')),
                ('config', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='execution_logs', to='metadata.triggerconfig', verbose_name='Tetikleme')),
                ('integration', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, to='metadata.integrationconfig', verbose_name='Entegrasyon')),
            ],
            options={
                'verbose_name': 'Tetikleme Logu',
                'verbose_name_plural': 'Tetikleme Logları',
                'db_table': 'trigger_log',
                'ordering': ['-triggered_at'],
            },
        ),

        # TriggerRateLimit Model
        migrations.CreateModel(
            name='TriggerRateLimit',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('window_start', models.DateTimeField(verbose_name='Zaman Dilimi Başlangıcı')),
                ('trigger_count', models.IntegerField(default=0, verbose_name='Tetikleme Sayısı')),
                ('config', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='metadata.triggerconfig', verbose_name='Tetikleme')),
            ],
            options={
                'verbose_name': 'Rate Limit',
                'verbose_name_plural': 'Rate Limitler',
                'db_table': 'trigger_rate_limit',
                'unique_together': {('config', 'window_start')},
            },
        ),

        # Indexes
        migrations.AddIndex(
            model_name='triggerconfig',
            index=models.Index(fields=['integration', 'is_active', '-priority'], name='trigger_con_integr_idx'),
        ),
        migrations.AddIndex(
            model_name='triggerconfig',
            index=models.Index(fields=['-created_at'], name='trigger_con_created_idx'),
        ),
        migrations.AddIndex(
            model_name='triggerlog',
            index=models.Index(fields=['-triggered_at'], name='trigger_log_trigger_idx'),
        ),
        migrations.AddIndex(
            model_name='triggerlog',
            index=models.Index(fields=['config', '-triggered_at'], name='trigger_log_config__idx'),
        ),
        migrations.AddIndex(
            model_name='triggerlog',
            index=models.Index(fields=['status'], name='trigger_log_status_idx'),
        ),
        migrations.AddIndex(
            model_name='triggerratelimit',
            index=models.Index(fields=['config', 'window_start'], name='trigger_rat_config__idx'),
        ),
    ]
