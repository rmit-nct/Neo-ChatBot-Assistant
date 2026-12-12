import pytest

from app.core.config import Settings


def test_external_settings_are_opt_in_and_billing_stays_local(tmp_path):
    team = tmp_path / "team.env"
    team.write_text(
        "SUPABASE_URL=https://project.supabase.co/\n"
        "SUPABASE_SERVICE_ROLE_KEY=private-test-value\n"
        "OPENROUTER_API_KEY=fake-shared-key\n"
        "OPENROUTER_CHAT_MODEL=paid\n"
        "OPENROUTER_ALLOW_PAID=true\n"
        "OPENROUTER_BASE_URL=https://example.invalid\n"
        "RAG_PUBLIC_FAQ_PREVIEWS=true\n"
    )
    settings = Settings(
        _env_file=None,
        neo_team_env_file=str(team),
        openrouter_chat_model="openrouter/free",
        openrouter_allow_paid=False,
        openrouter_api_key="",
        openrouter_base_url="https://openrouter.ai/api/v1",
        supabase_anon_key="other-project",
        rag_public_faq_previews=False,
    ).with_team_credentials()
    assert settings.supabase_url == "https://project.supabase.co"
    assert settings.supabase_anon_key == ""
    assert settings.openrouter_api_key == "fake-shared-key"
    assert not settings.openrouter_allow_paid
    assert settings.openrouter_chat_model == "openrouter/free"
    assert not settings.rag_public_faq_previews
    assert "private-test-value" not in repr(settings)
    assert "fake-shared-key" not in repr(settings)


def test_incomplete_file_never_reuses_another_projects_key(tmp_path):
    team = tmp_path / "team.env"
    team.write_text("SUPABASE_URL=https://example.invalid")
    with pytest.raises(ValueError, match="service key"):
        Settings(
            _env_file=None, neo_team_env_file=str(team), supabase_service_role_key="another"
        ).with_team_credentials()
