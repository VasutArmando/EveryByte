from datetime import datetime, timezone

import pytest

from database.models import Dog, Role

VALID = {
    "name": "Rex", "breed": "Mixed", "age_group": "young_adult", "approx_birth_date": "2024-05",
    "size": "medium", "sex": "male", "coat_type": "short", "shedding_level": "medium",
    "is_neutered": True, "is_microchipped": True, "is_vaccinated": True,
    "has_special_medical_needs": False,
    "temperament": "friendly", "energy_level": "moderate", "trainability": "easy",
    "barking_level": "occasional", "leash_trained": True, "car_trained": False,
    "food_aggression": False, "prey_drive": True, "other_behavioral_issues": False,
    "compatibility": "dogs_and_kids", "can_stay_alone": "yes_short",
    "yard_requirement": "preferred", "can_climb_stairs": True,
}


def _login(client, email, password="parola1234"):
    token = client.post("/auth/login", json={"email": email, "password": password}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_h(client, make_user):
    make_user("admin@example.com", role=Role.ADMIN)
    return _login(client, "admin@example.com")


@pytest.fixture()
def client_h(client, make_user):
    make_user("client@example.com", role=Role.CLIENT)
    return _login(client, "client@example.com")


# ---------------------------------------------------------------- success
def test_admin_creates_dog_and_gets_201_with_full_response(client, admin_h, db_session):
    r = client.post("/dogs", json=VALID, headers=admin_h)
    assert r.status_code == 201
    body = r.json()
    assert {k: body[k] for k in VALID} == VALID          # every submitted field echoed back
    assert isinstance(body["id"], int) and body["created_at"]

    row = db_session.get(Dog, body["id"])
    assert row.breed == "Mixed" and row.age_group.value == "young_adult"
    assert row.compatibility.value == "dogs_and_kids" and row.prey_drive is True
    assert row.status.value == "available"


def test_approx_birth_date_is_optional(client, admin_h):
    payload = {k: v for k, v in VALID.items() if k != "approx_birth_date"}
    r = client.post("/dogs", json=payload, headers=admin_h)
    assert r.status_code == 201 and r.json()["approx_birth_date"] is None


def test_text_is_trimmed(client, admin_h):
    r = client.post("/dogs", json={**VALID, "name": "  Rex  ", "breed": " Labrador "}, headers=admin_h)
    assert r.status_code == 201 and r.json()["name"] == "Rex" and r.json()["breed"] == "Labrador"


# ------------------------------------------------------------ authorization
def test_unauthenticated_is_401(client):
    r = client.post("/dogs", json=VALID)
    assert r.status_code == 401 and r.headers["www-authenticate"] == "Bearer"


def test_invalid_token_is_401(client):
    assert client.post("/dogs", json=VALID, headers={"Authorization": "Bearer nope"}).status_code == 401


def test_client_is_403_and_nothing_is_saved(client, client_h, db_session):
    r = client.post("/dogs", json=VALID, headers=client_h)
    assert r.status_code == 403
    assert db_session.query(Dog).count() == 0


def test_auth_is_checked_before_payload_validation(client, client_h):
    # callers without admin rights learn nothing about the schema, even with a broken body
    assert client.post("/dogs", json={"name": "x"}, headers=client_h).status_code == 403
    assert client.post("/dogs", json={"name": "x"}).status_code == 401


# --------------------------------------------------------------- validation
@pytest.mark.parametrize("field", ["name", "breed", "age_group", "size", "sex", "coat_type",
                                   "shedding_level", "is_neutered", "temperament", "energy_level",
                                   "trainability", "barking_level", "compatibility",
                                   "can_stay_alone", "yard_requirement", "can_climb_stairs"])
def test_missing_required_field_is_422_and_names_the_field(client, admin_h, field):
    payload = {k: v for k, v in VALID.items() if k != field}
    r = client.post("/dogs", json=payload, headers=admin_h)
    assert r.status_code == 422
    assert any(err["loc"][-1] == field for err in r.json()["detail"])


@pytest.mark.parametrize("field,bad", [
    ("age_group", "ancient"), ("size", "huge"), ("sex", "unknown"), ("coat_type", "curly"),
    ("shedding_level", "extreme"), ("temperament", "grumpy"), ("energy_level", "lazy"),
    ("trainability", "impossible"), ("barking_level", "silent"), ("compatibility", "everyone"),
    ("can_stay_alone", "maybe"), ("yard_requirement", "always"),
])
def test_invalid_enum_value_is_422(client, admin_h, field, bad):
    r = client.post("/dogs", json={**VALID, field: bad}, headers=admin_h)
    assert r.status_code == 422
    assert any(err["loc"][-1] == field for err in r.json()["detail"])


@pytest.mark.parametrize("bad", ["2024-13", "2024-00", "May 2024", "2024-5", "24-05", "2024-05-01", ""])
def test_malformed_birth_date_is_422(client, admin_h, bad):
    assert client.post("/dogs", json={**VALID, "approx_birth_date": bad}, headers=admin_h).status_code == 422


def test_future_and_ancient_birth_dates_are_422(client, admin_h):
    future = f"{datetime.now(timezone.utc).year + 1}-01"
    assert client.post("/dogs", json={**VALID, "approx_birth_date": future}, headers=admin_h).status_code == 422
    assert client.post("/dogs", json={**VALID, "approx_birth_date": "1900-01"}, headers=admin_h).status_code == 422


def test_blank_name_or_breed_is_422(client, admin_h):
    assert client.post("/dogs", json={**VALID, "name": "   "}, headers=admin_h).status_code == 422
    assert client.post("/dogs", json={**VALID, "breed": ""}, headers=admin_h).status_code == 422


def test_non_boolean_is_422(client, admin_h):
    assert client.post("/dogs", json={**VALID, "is_vaccinated": "maybe"}, headers=admin_h).status_code == 422


def test_unknown_field_is_422(client, admin_h):
    r = client.post("/dogs", json={**VALID, "breeed": "typo"}, headers=admin_h)
    assert r.status_code == 422


# ------------------------------------------------------------------ swagger
EXPECTED_ENUMS = {
    "age_group": ["puppy", "junior", "young_adult", "adult", "senior"],
    "size": ["toy", "small", "medium", "large", "giant"],
    "sex": ["male", "female"],
    "coat_type": ["short", "medium", "long", "wirehaired", "hairless_hypoallergenic"],
    "shedding_level": ["minimal", "low", "medium", "high"],
    "temperament": ["shy", "calm", "friendly", "playful", "independent"],
    "energy_level": ["calm", "low", "moderate", "energetic", "very_energetic"],
    "trainability": ["very_easy", "easy", "moderate", "hard", "stubborn"],
    "barking_level": ["quiet", "occasional", "moderate", "frequent", "very_vocal"],
    "compatibility": ["any_family", "dogs_and_kids", "dogs_only", "single_pet", "adults_only"],
    "can_stay_alone": ["yes_hours", "yes_short", "no_separation_anxiety", "unknown"],
    "yard_requirement": ["required", "preferred", "not_required"],
}


def test_openapi_documents_every_enum_option_exactly(client):
    spec = client.get("/openapi.json").json()
    schemas = spec["components"]["schemas"]
    props = schemas["DogCreateRequest"]["properties"]
    for field, expected in EXPECTED_ENUMS.items():
        prop = props[field]
        ref = prop.get("$ref") or prop["allOf"][0]["$ref"]
        assert schemas[ref.rsplit("/", 1)[-1]]["enum"] == expected, field
    assert "breed" in schemas["DogCreateRequest"]["required"]
    assert {"id", "created_at"} <= set(schemas["DogResponse"]["properties"])
    post = spec["paths"]["/dogs"]["post"]
    assert "201" in post["responses"] and "401" in post["responses"] and "403" in post["responses"]
    assert post.get("security")   # shows the padlock / Authorize in Swagger
