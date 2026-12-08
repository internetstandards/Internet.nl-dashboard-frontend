# SPDX-License-Identifier: Apache-2.0
"""Run the real Django API and Dramatiq actor against a disposable browser-test database.

Point DASHBOARD_BACKEND_PATH at an installed backend checkout. The launcher never
uses the development database. Only the broker and DNS are replaced for repeatable
local tests; sessions, CSRF, multipart parsing, validation and writes use real code.
"""

import importlib
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import types

backend = Path(os.environ["DASHBOARD_BACKEND_PATH"]).resolve()
sys.path.insert(0, str(backend))

with TemporaryDirectory(prefix="internetnl-browser-") as temporary:
    os.environ["DJANGO_DATABASE"] = "test"
    os.environ["DB_NAME"] = str(Path(temporary) / "browser.sqlite3")
    os.environ["MEDIA_ROOT"] = str(Path(temporary) / "uploads")
    os.environ["LOCKFILE_DIR"] = str(Path(temporary) / "locks")
    os.environ["BROKER"] = "memory://"
    os.environ["SECRET_KEY"] = "isolated-domain-batch-browser-tests"
    os.environ["DEBUG"] = "1"
    base = importlib.import_module("dashboard.settings")
    isolated = types.ModuleType("domain_batch_browser_settings")
    for name in dir(base):
        if name.isupper():
            setattr(isolated, name, getattr(base, name))
    isolated.DATABASES = {
        "default": {"ENGINE": "django.db.backends.sqlite3", "NAME": os.environ["DB_NAME"], "OPTIONS": {"timeout": 30}}
    }
    isolated.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    isolated.CSRF_TRUSTED_ORIGINS = ["http://127.0.0.1:4173", "http://localhost:4173"]
    isolated.SESSION_COOKIE_SECURE = False
    isolated.MEDIA_ROOT = Path(temporary) / "uploads"
    isolated.CSRF_COOKIE_SECURE = False
    # Exercise the proxy with production-style cookies scoped to an upstream host.
    if os.environ.get("DASHBOARD_E2E_REMOTE_COOKIES") == "1":
        isolated.SESSION_COOKIE_DOMAIN = isolated.CSRF_COOKIE_DOMAIN = "browser-backend.invalid"
        isolated.SESSION_COOKIE_SECURE = isolated.CSRF_COOKIE_SECURE = True
    isolated.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    isolated.CELERY_BROKER_URL = "memory://"
    isolated.CELERY_RESULT_BACKEND = "cache+memory://"
    isolated.DRAMATIQ_BROKER = {
        "BROKER": "dramatiq.brokers.stub.StubBroker",
        "OPTIONS": {},
        "MIDDLEWARE": [
            "dramatiq.middleware.Pipelines",
            "dramatiq.middleware.Retries",
            "dramatiq.middleware.TimeLimit",
            "dramatiq.middleware.Callbacks",
            "dramatiq.middleware.AgeLimit",
            "dramatiq.middleware.GroupCallbacks",
            "django_dramatiq.middleware.DbConnectionsMiddleware",
        ],
    }
    isolated.DRAMATIQ_RESULT_BACKEND = {
        "BACKEND": "dramatiq.results.backends.StubBackend",
        "BACKEND_OPTIONS": {},
        "MIDDLEWARE_OPTIONS": {"store_results": False},
    }
    isolated.LOGGING = {
        "version": 1,
        "disable_existing_loggers": False,
        "handlers": {"console": {"class": "logging.StreamHandler"}},
        "root": {"handlers": ["console"], "level": "WARNING"},
    }
    sys.modules[isolated.__name__] = isolated
    os.environ["DJANGO_SETTINGS_MODULE"] = isolated.__name__

    import django

    django.setup()
    from websecmap.celery import app as celery_app

    # Private report reads enqueue access logs. Keep these tasks local, just like
    # the Dramatiq batches, so browser fixtures cannot reach development workers.
    celery_app.conf.update(broker_url="memory://", result_backend="cache+memory://")
    assert celery_app.conf.broker_url == "memory://"
    from django.core.management import call_command

    call_command("migrate", verbosity=0, interactive=False)

    from constance import config

    config.DASHBOARD_MAXIMUM_DOMAINS_PER_LIST = 3
    config.DASHBOARD_MAXIMUM_DOMAINS_PER_SPREADSHEET = 20000
    config.SUBDOMAIN_SUGGESTION_ENABLED = True
    config.SHOW_SIGNUP_FORM = True
    from django.contrib.auth.models import User
    from websecmap import tldextract as domains
    from tldextract import TLDExtract

    domains.extract = TLDExtract(cache_dir=None, suffix_list_urls=())
    from websecmap.organizations.models import Url
    from dashboard.internet_nl_dashboard.models import Account, DashboardUser, UrlList

    Account.objects.create(name="Fallback account for incomplete new users")
    design_accounts = ("design", "design-crud", "design-filters", "design-language", "design-mobile", "design-query", "design-imports", "design-internetnl-light", "design-internetnl-dark", "design-neutral-light", "design-neutral-dark", "design-admin", "design-workspace", "design-auth", "design-mfa", "design-reset", "design-settings", "design-passkey", "design-legacy", "design-metric-preferences")
    for name in ("picker", "drop", "list", "corrections", "text", "failure", "cancel", "stalled", "overwrite", "session", *design_accounts):
        account = Account.objects.create(name="Browser " + name)
        user = User.objects.create_user(
            username="browser-" + name, password="browser-test-password", email=f"browser-{name}@example.test" if name in ("design-auth", "design-mfa", "design-reset", "design-settings", "design-passkey") else "", is_superuser=name in ("session", "design-admin", "design-legacy")
        )
        DashboardUser.objects.create(user=user, account=account)
        urllist = UrlList.objects.create(account=account, name="Browser uploads", enable_scans=False)
        existing = Url.add("existing.nl")
        urllist.urls.add(existing)
        if name in design_accounts:
            urllist.name = "Public websites"
            urllist.enable_scans = True
            urllist.automated_scan_frequency = "every 1st day of the month"
            urllist.automatically_share_new_reports = True
            urllist.save()
            urllist.urls.clear()
            for hostname, tags in (("internet.nl", ("platform", "production")), ("www.example.nl", ("production",)), ("portal.example.nl", ("services",))):
                url = Url.add(hostname)
                urllist.urls.add(url)
                urllist.taggedurlinurllist_set.get(url=url).tags.add(*tags)
            emails = UrlList.objects.create(account=account, name="Email domains", enable_scans=True, scan_type="mail")
            emails.urls.add(Url.add("example.nl"), Url.add("example.org"))
            UrlList.objects.create(account=account, name="New domains to review", enable_scans=False)
        if name == "overwrite":
            urllist.urls.add(Url.add("remove.nl"))
            urllist.taggedurlinurllist_set.get(url=existing).tags.add("original")
        if name == "stalled":
            from datetime import timedelta
            from django.utils.timezone import now
            from dashboard.internet_nl_dashboard.models import DomainBatch

            DomainBatch.objects.create(
                account=account,
                user=user.dashboarduser,
                urllist=urllist,
                target_list=True,
                source="spreadsheet",
                filename="stalled.csv",
                stage="addition",
                status="running",
                worker_token="crashed-browser-worker",
                updated_on=now() - timedelta(hours=1),
            )

    # Report storage, permissions, share-code checks and cancellation use the real API.
    # Tokens and TOTP below belong only to these disposable test users.
    import json
    from allauth.account.forms import default_token_generator
    from allauth.account.utils import user_pk_to_url_str
    from allauth.account.models import EmailAddress, EmailConfirmationHMAC
    from allauth.mfa.totp.internal.auth import TOTP

    TOTP.activate(User.objects.get(username="browser-design-mfa"), "JBSWY3DPEHPK3PXP")
    reset_user = User.objects.get(username="browser-design-reset")
    auth_fixtures = Path.cwd() / ".cache/e2e-auth-fixtures.json"
    verify_address = EmailAddress.objects.create(user=User.objects.get(username="browser-design-auth"), email="verify-auth@example.test", verified=False, primary=False)
    auth_fixtures.write_text(json.dumps({"reset_key": f"{user_pk_to_url_str(reset_user)}-{default_token_generator.make_token(reset_user)}", "verification_key": EmailConfirmationHMAC(verify_address).key}))
    auth_fixtures.chmod(0o600)
    from datetime import timedelta
    from django.utils.timezone import now
    from websecmap.reporting.diskreport import store_report
    from dashboard.internet_nl_dashboard.models import AccountInternetNLScan, AccountInternetNLScanLog, UrlListReport

    workspace = Account.objects.get(name="Browser design-workspace")
    websites = workspace.urllist_set.get(name="Public websites")
    websites.enable_report_sharing_page = True
    websites.save()

    def calculation(previous=False, report_type="web"):
        fields = ["internet_nl_web_ipv6", "internet_nl_web_dnssec", "internet_nl_web_tls", "internet_nl_web_appsecpriv", "internet_nl_web_rpki", "internet_nl_web_ipv6_ns_address", "internet_nl_web_ipv6_ns_reach", "internet_nl_web_https_tls_version"] if report_type == "web" else ["internet_nl_mail_dashboard_ipv6", "internet_nl_mail_dashboard_dnssec", "internet_nl_mail_dashboard_auth", "internet_nl_mail_dashboard_tls", "internet_nl_mail_dashboard_rpki", "internet_nl_mail_ipv6_ns_address", "internet_nl_mail_ipv6_ns_reach", "internet_nl_mail_starttls_tls_version"]
        urls = []
        for index, hostname in enumerate(("internet.nl", "example.org", "unscanned.nl")):
            ratings = {key: {"test_result": "failed" if (previous and index == 0) or index == 1 else "passed", "translation": "bad" if index == 1 else "good", "ok": 0 if index == 1 else 1, "simple_progression": 100 if (previous and index == 0) or index == 1 else 400, "since": now().timestamp(), "evidence": '{"answer":"example evidence"}'} for key in fields}
            ratings["internet_nl_score"] = {"internet_nl_score": 0 if previous and index == 0 else 100 if index == 0 else 50, "internet_nl_url": f"https://internet.nl/site/{hostname}/123/"}
            urls.append({"url": hostname, "url_id": index+1, "ratings": {}, "endpoints": [{"id": index+1, "ratings": ratings}] if index < 2 else [], "total_issues": 1 if index == 1 else 0})
        stats = {}
        for key in fields:
            stats[key] = {"ok": 0 if previous else 1, "high": 2 if previous else 1, "medium": 0, "low": 0, "not_applicable": 0, "not_testable": 1, "error_in_test": 0, "pct_ok": 0 if previous else 100/3, "pct_high": 200/3 if previous else 100/3, "pct_medium": 0, "pct_low": 0, "pct_not_applicable": 0, "pct_not_testable": 100/3, "pct_error_in_test": 0}
        return {"urls": urls, "statistics_per_issue_type": stats, "total_urls": 3}

    for code, previous, protected, age in (("design-history-web-6", True, False, 6), ("design-history-web-5", True, False, 5), ("design-history-web-4", True, False, 4), ("design-history-web-3", False, False, 3), ("design-previous-web", True, False, 2), ("design-protected-web", False, True, 1), ("design-public-web", False, False, 0)):
        report = UrlListReport.objects.create(urllist=websites, at_when=now()-timedelta(days=age), calculation={}, total_urls=3, average_internet_nl_score=25 if previous else 75, report_type="web", is_publicly_shared=True, is_shared_on_homepage=not protected, public_report_code=code, public_share_code="browser-share-code" if protected else "")
        store_report(report.id, "UrlListReport", calculation(previous))
    public_mail_report = UrlListReport.objects.create(urllist=websites, at_when=now(), calculation={}, total_urls=3, average_internet_nl_score=75, report_type="mail", is_publicly_shared=True, is_shared_on_homepage=True, public_report_code="design-public-mail")
    store_report(public_mail_report.id, "UrlListReport", calculation(report_type="mail"))
    preference_list = Account.objects.get(name="Browser design-metric-preferences").urllist_set.get(name="Public websites")
    for report_type in ("web", "mail"):
        preference_report = UrlListReport.objects.create(urllist=preference_list, at_when=now(), calculation={}, total_urls=3, average_internet_nl_score=75, report_type=report_type)
        store_report(preference_report.id, "UrlListReport", calculation(report_type=report_type))
    finished = AccountInternetNLScan.objects.create(account=workspace, urllist=websites, state="finished", started_on=now()-timedelta(minutes=10), finished_on=now()-timedelta(minutes=2), report=report)
    active_scan = AccountInternetNLScan.objects.create(account=workspace, urllist=websites, state="running scan", started_on=now()-timedelta(minutes=1))
    for scan in (finished, active_scan):
        AccountInternetNLScanLog.objects.create(scan=scan, state="requested", at_when=scan.started_on)
        AccountInternetNLScanLog.objects.create(scan=scan, state=scan.state, at_when=now())
    # Creating test accounts must never contact an external scanning service.
    Account.connect_to_internet_nl_api = staticmethod(lambda *_args: False)

    from dashboard.internet_nl_dashboard.logic import domain_batches

    domain_batches.has_a_or_aaaa = lambda domain: domain != "unresolvable.nl"
    domain_batches.has_soa = lambda domain: False
    from dramatiq import Worker, get_broker

    worker = Worker(get_broker(), worker_threads=1, worker_timeout=100)
    worker.start()
    try:
        call_command("runserver", "127.0.0.1:18765", use_reloader=False, verbosity=0)
    finally:
        worker.stop()
