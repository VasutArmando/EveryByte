"""Idempotent seed data.  Run:  python -m database.seed   (after `alembic upgrade head`)

Every record is looked up by a natural key first (email, trait name, dog name + box,
media url...) and only created if missing, so running it repeatedly never duplicates
rows or raises unique-constraint errors. Existing passwords are never overwritten.
"""
import os
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from database.models import (AdoptionRequest, AgeGroup, BarkingLevel, CanStayAlone, CoatType,
                             Compatibility, Dog, DogMedia, DogSize, DogStatus, EnergyLevel, Event,
                             MediaType, MedicalRecord, RequestStatus, Role, Sex, SheddingLevel,
                             SuccessStory, Temperament, Trainability, Trait, User, YardRequirement)
from database.security import hash_password

ADMIN_PASSWORD = os.getenv("SEED_ADMIN_PASSWORD", "admin12345")
CLIENT_PASSWORD = os.getenv("SEED_CLIENT_PASSWORD", "client12345")

USERS = [
    dict(email="admin@example.com", full_name="Admin Demo", role=Role.ADMIN, password=ADMIN_PASSWORD),
    dict(email="staff@example.com", full_name="Staff Demo", role=Role.ADMIN, password=ADMIN_PASSWORD),
    dict(email="ana@example.com", full_name="Ana Pop", role=Role.CLIENT, password=CLIENT_PASSWORD,
         housing_type="apartment", has_children=True, gdpr_consent=True),
    dict(email="mihai@example.com", full_name="Mihai Ionescu", role=Role.CLIENT, password=CLIENT_PASSWORD,
         housing_type="house", has_other_pets=True, gdpr_consent=True),
]

# Shared defaults; each dog below overrides what differs.
_PROFILE = dict(
    is_microchipped=True, is_vaccinated=True, has_special_medical_needs=False,
    leash_trained=True, car_trained=True, food_aggression=False, prey_drive=False,
    other_behavioral_issues=False, can_climb_stairs=True,
    shedding_level=SheddingLevel.MEDIUM, trainability=Trainability.MODERATE,
    barking_level=BarkingLevel.OCCASIONAL, yard_requirement=YardRequirement.PREFERRED,
    can_stay_alone=CanStayAlone.YES_SHORT,
)

def _dog(**overrides) -> dict:
    return {**_PROFILE, **overrides}


# Placeholder links: replace with real image / GIF URLs (or Azure Blob URLs later).
DOGS = [
    _dog(name="Rex", breed="Mixed", box_number="A12", sex=Sex.MALE,
         age_group=AgeGroup.YOUNG_ADULT, approx_birth_date="2024-06", size=DogSize.MEDIUM,
         coat_type=CoatType.SHORT, is_neutered=True, temperament=Temperament.FRIENDLY,
         energy_level=EnergyLevel.MODERATE, compatibility=Compatibility.ANY_FAMILY,
         description="Friendly and energetic.", traits=["calm", "good with kids"],
         media=[("https://example.com/dogs/rex_1.jpg", MediaType.IMAGE),
                ("https://example.com/dogs/rex_2.jpg", MediaType.IMAGE),
                ("https://example.com/dogs/rex_play.gif", MediaType.GIF)]),
    _dog(prey_drive=True, barking_level=BarkingLevel.FREQUENT,
         name="Luna", breed="Terrier mix", box_number="B07", sex=Sex.FEMALE,
         age_group=AgeGroup.JUNIOR, approx_birth_date="2025-10", size=DogSize.SMALL,
         coat_type=CoatType.WIREHAIRED, is_neutered=True, temperament=Temperament.PLAYFUL,
         energy_level=EnergyLevel.ENERGETIC, trainability=Trainability.EASY,
         compatibility=Compatibility.DOGS_AND_KIDS, can_stay_alone=CanStayAlone.YES_SHORT,
         description="Playful and curious.", traits=["playful"],
         media=[("https://example.com/dogs/luna_1.png", MediaType.IMAGE),
                ("https://example.com/dogs/luna_wag.gif", MediaType.GIF)]),
    _dog(has_special_medical_needs=True, can_climb_stairs=False,
         shedding_level=SheddingLevel.HIGH, barking_level=BarkingLevel.QUIET,
         name="Bruno", breed="Shepherd mix", box_number="C03", sex=Sex.MALE,
         age_group=AgeGroup.SENIOR, approx_birth_date="2018-12", size=DogSize.LARGE,
         coat_type=CoatType.MEDIUM, is_neutered=True, temperament=Temperament.CALM,
         energy_level=EnergyLevel.LOW, trainability=Trainability.EASY,
         compatibility=Compatibility.DOGS_ONLY, can_stay_alone=CanStayAlone.YES_HOURS,
         yard_requirement=YardRequirement.NOT_REQUIRED,
         description="Senior, gentle, loves walks.", traits=["calm", "senior"],
         media=[("https://example.com/dogs/bruno_1.jpg", MediaType.IMAGE),
                ("https://example.com/dogs/bruno_walk.gif", MediaType.GIF)]),
    _dog(name="Maya", breed="Metis", box_number="A08", sex=Sex.FEMALE,
         age_group=AgeGroup.ADULT, approx_birth_date="2021-04", size=DogSize.MEDIUM,
         coat_type=CoatType.SHORT, is_neutered=True, temperament=Temperament.FRIENDLY,
         energy_level=EnergyLevel.MODERATE, compatibility=Compatibility.ANY_FAMILY,
         status=DogStatus.ADOPTED,
         intake_date=date(2023, 5, 14),
         markings="Crem cu alb pe piept",
         medical_status="Clinic sănătoasă",
         capture_location="Cluj-Napoca",
         description="Adoptată de o familie din Cluj-Napoca după ce a cucerit pe toată lumea prin blândețea ei.",
         traits=["calm", "friendly"],
         media=[("/images/caine-boxa-despre.jpg", MediaType.IMAGE)]),
    # Extra diverse shelter dogs covering all sizes, age groups, statuses & long stays
    _dog(name="Pufi", breed="Metis bichon", box_number="B 12", sex=Sex.FEMALE,
         age_group=AgeGroup.PUPPY, approx_birth_date="2026-08", size=DogSize.TOY,
         coat_type=CoatType.HAIRLESS_HYPOALLERGENIC, shedding_level=SheddingLevel.MINIMAL,
         is_neutered=False, temperament=Temperament.PLAYFUL,
         energy_level=EnergyLevel.MODERATE, compatibility=Compatibility.ANY_FAMILY,
         can_stay_alone=CanStayAlone.YES_SHORT, yard_requirement=YardRequirement.NOT_REQUIRED,
         intake_date=date(2026, 10, 5),
         identification_number="T 25011",
         markings="Alb crem, urechi moi",
         medical_status="Clinic sănătoasă",
         capture_location="Mănăștur",
         description="Pui blând de talie foarte mică, ideal pentru apartament.",
         traits=["playful"],
         media=[("/images/caine-boxa-hero.jpg", MediaType.IMAGE)]),
    _dog(name="Nero", breed="Metis", box_number="B 89", sex=Sex.MALE,
         age_group=AgeGroup.ADULT, approx_birth_date="2020-02", size=DogSize.MEDIUM,
         coat_type=CoatType.SHORT, is_neutered=True, temperament=Temperament.CALM,
         energy_level=EnergyLevel.LOW, compatibility=Compatibility.DOGS_AND_KIDS,
         can_stay_alone=CanStayAlone.YES_HOURS, yard_requirement=YardRequirement.NOT_REQUIRED,
         intake_date=date(2021, 1, 12),
         identification_number="T 21016",
         markings="Negru cu crem",
         medical_status="Clinic sănătos",
         capture_location="Cantonului",
         description="Câine adult aflat de mai mulți ani în adăpost; răspunde bine la o abordare calmă.",
         traits=["calm"],
         media=[("/images/caine-boxa-hero.jpg", MediaType.IMAGE)]),
    _dog(name="Thor", breed="Ciobănesc mioritic mix", box_number="B 44", sex=Sex.MALE,
         age_group=AgeGroup.ADULT, approx_birth_date="2020-09", size=DogSize.GIANT,
         coat_type=CoatType.LONG, shedding_level=SheddingLevel.HIGH,
         is_neutered=True, temperament=Temperament.CALM,
         energy_level=EnergyLevel.MODERATE, compatibility=Compatibility.DOGS_ONLY,
         can_stay_alone=CanStayAlone.YES_HOURS, yard_requirement=YardRequirement.REQUIRED,
         intake_date=date(2022, 11, 24),
         identification_number="T 22386",
         markings="Negru cu cravată albă",
         medical_status="Clinic sănătos",
         capture_location="Ciucea",
         description="Câine impunător și liniștit, potrivit pentru o casă cu curte împrejmuită.",
         traits=["calm"],
         media=[("/images/caine-boxa-despre.jpg", MediaType.IMAGE)]),
    _dog(name="Bella", breed="Metis", box_number="105", sex=Sex.FEMALE,
         age_group=AgeGroup.SENIOR, approx_birth_date="2018-03", size=DogSize.SMALL,
         coat_type=CoatType.SHORT, is_neutered=True, temperament=Temperament.SHY,
         energy_level=EnergyLevel.CALM, compatibility=Compatibility.ADULTS_ONLY,
         can_stay_alone=CanStayAlone.YES_HOURS, yard_requirement=YardRequirement.NOT_REQUIRED,
         intake_date=date(2019, 6, 16),
         identification_number="T 19271",
         markings="Alb cu pete negre, coadă scurtă",
         medical_status="Clinic sănătoasă",
         capture_location="Colonia Pata Rât",
         description="Femelă aflată în adăpost din 2019; merită prioritate la adopție.",
         traits=["calm", "senior"],
         media=[("/images/caine-boxa-hero.jpg", MediaType.IMAGE)]),
    _dog(name="Max", breed="Labrador mix", box_number="B 31", sex=Sex.MALE,
         age_group=AgeGroup.YOUNG_ADULT, approx_birth_date="2024-03", size=DogSize.LARGE,
         coat_type=CoatType.SHORT, is_neutered=True, temperament=Temperament.FRIENDLY,
         energy_level=EnergyLevel.ENERGETIC, compatibility=Compatibility.ANY_FAMILY,
         status=DogStatus.RESERVED,
         intake_date=date(2025, 4, 18),
         identification_number="T 24109",
         markings="Auriu, blană scurtă",
         medical_status="Clinic sănătos",
         capture_location="Sopor",
         description="Energic și sociabil, rezervat pentru adopție.",
         traits=["playful", "good with kids"],
         media=[("/images/caine-boxa-despre.jpg", MediaType.IMAGE)]),
    _dog(name="Kira", breed="Metis terrier", box_number="B 19", sex=Sex.FEMALE,
         age_group=AgeGroup.JUNIOR, approx_birth_date="2025-11", size=DogSize.SMALL,
         coat_type=CoatType.WIREHAIRED, is_neutered=True, temperament=Temperament.PLAYFUL,
         energy_level=EnergyLevel.VERY_ENERGETIC, compatibility=Compatibility.ANY_FAMILY,
         status=DogStatus.ADOPTED,
         intake_date=date(2026, 2, 10),
         identification_number="T 24802",
         markings="Maro deschis",
         medical_status="Clinic sănătoasă",
         capture_location="Gheorgheni",
         description="Adoptată recent de o familie activă din Cluj.",
         traits=["playful"],
         media=[("/images/caine-boxa-hero.jpg", MediaType.IMAGE)]),
]


def _get_or_create_user(db: Session, data: dict) -> User:
    data = dict(data)
    email = data["email"].lower()
    user = db.scalar(select(User).where(User.email == email))
    if user:
        return user
    password = data.pop("password")
    user = User(password_hash=hash_password(password), **data)
    db.add(user)
    return user


def _get_or_create_trait(db: Session, name: str) -> Trait:
    trait = db.scalar(select(Trait).where(Trait.name == name))
    if not trait:
        trait = Trait(name=name, category="behavior")
        db.add(trait)
        db.flush()
    return trait


def _get_or_create_dog(db: Session, spec: dict) -> Dog:
    fields = {k: v for k, v in spec.items() if k not in ("traits", "media")}
    dog = db.scalar(select(Dog).where(Dog.name == spec["name"], Dog.box_number == spec["box_number"]))
    if not dog:
        fields.setdefault("status", DogStatus.AVAILABLE)
        fields.setdefault("intake_date", datetime.now(timezone.utc).date())
        dog = Dog(**fields)
        db.add(dog)
        db.flush()
    else:  # re-sync the demo dogs' profile (also refreshes rows left over from older schemas)
        for key, value in fields.items():
            setattr(dog, key, value)

    existing_traits = {t.name for t in dog.traits}
    for name in spec["traits"]:
        if name not in existing_traits:
            dog.traits.append(_get_or_create_trait(db, name))

    existing_urls = {m.url for m in dog.media}
    has_primary = any(m.is_primary for m in dog.media)
    for order, (url, media_type) in enumerate(spec["media"]):
        if url in existing_urls:
            continue
        make_primary = (not has_primary) and media_type is MediaType.IMAGE
        dog.media.append(DogMedia(url=url, media_type=media_type, sort_order=order, is_primary=make_primary))
        has_primary = has_primary or make_primary
    return dog


EVENTS = [
    dict(
        title="Program multianual de sterilizare a pisicilor de rasă comună și a metișilor",
        starts_at=datetime(2026, 3, 17, 9, 0, tzinfo=timezone.utc),
        date_label="2026",
        tag="Campanie activă",
        location="Cluj-Napoca",
        description=(
            "Prin HCL nr. 68/16.02.2026 a fost aprobat Programul multianual de sterilizare a "
            "pisicilor de rasă comună și a metișilor fără stăpân de pe raza municipiului "
            "Cluj-Napoca. Pentru anul 2026 a fost alocată din bugetul local suma de 123.900 lei "
            "(fără TVA), care acoperă anestezia, intervenția de sterilizare, tratamentul "
            "postoperator și cazarea pentru minimum o noapte în perioada postoperatorie.\n\n"
            "Domeniul Public Napoca a contractat serviciile de sterilizare prin contractul nr. "
            "18/17.03.2026 cu SC Healthy Pet Center SRL, iar capturarea și transportul sunt "
            "realizate cu sprijinul voluntarilor Asociației Nuca Animal Welfare."
        ),
        contact="Sesizări: +40 724 534 425 (luni–vineri, 09:00–17:00) · asociatia_nuca@yahoo.com",
    ),
    dict(
        title="Adoptă un prieten pe viață!",
        starts_at=datetime(2026, 5, 2, 10, 0, tzinfo=timezone.utc),
        date_label="2026-05-02",
        tag="Proiect de adopție",
        location="Cluj-Napoca",
        description=(
            "Prin HCL 69/16.02.2026 a fost aprobat proiectul „ADOPTĂ UN PRIETEN PE VIAȚĂ” și "
            "încheierea unui protocol de cooperare între Municipiul Cluj-Napoca, Domeniul Public "
            "Napoca SA – Centrul de gestionare câini fără stăpân, Clubul Sportiv Universitatea "
            "Cluj, Asociația Sportivă Fotbal Club Universitatea Cluj, ACS U-BT Cluj-Napoca, Sala "
            "Polivalentă SA – BT Arena Cluj, Direcția Județeană pentru Sport și Tinere Cluj și "
            "Inspectoratul de Poliție Județean Cluj – Biroul Protecția Animalelor.\n\n"
            "Scopul proiectului este promovarea adopției câinilor fără stăpân din adăpostul "
            "public și informarea comunității privind importanța sterilizării ca modalitate de "
            "prevenție a înmulțirii necontrolate. Sportivii cluburilor clujene partenere "
            "promovează câinii din adăpost și încurajează comportamente responsabile față de "
            "animale."
        ),
        contact=None,
    ),
    dict(
        title="Programul multianual de sterilizare a pisicilor de rasă comună și a metișilor (etapa 2024)",
        starts_at=datetime(2024, 10, 24, 9, 0, tzinfo=timezone.utc),
        date_label="2024",
        tag="Arhivă 2024",
        location="Cluj-Napoca",
        description=(
            "Prin HCL nr. 682/11.10.2024 a fost aprobat Programul multianual de sterilizare "
            "pentru pisicile de rasă comună și metișii fără stăpân din municipiul Cluj-Napoca, "
            "cu o alocare pe anul 2024 de 35.000 lei (fără TVA) din bugetul local pentru "
            "anestezie, operația de sterilizare, tratament postoperator și cel puțin o noapte de "
            "cazare.\n\n"
            "Serviciile au fost contractate de RADP Cluj-Napoca prin contractul nr. 135/24.10.2024 "
            "cu SC Healthy Pet Center SRL, cu implicarea voluntarilor asociației Nuca Animal "
            "Welfare pentru capturare și transport la cabinet."
        ),
        contact="Sesizări: +40 724 534 425 (luni–vineri, 09:00–17:00) · asociatia_nuca@yahoo.com",
    ),
    dict(
        title="Ziua internațională a animalelor fără stăpân",
        starts_at=datetime(2024, 4, 4, 10, 0, tzinfo=timezone.utc),
        date_label="2024-04-04",
        tag="Arhivă 2024",
        location="Str. Bobâlnei, nr. 65",
        description=(
            "Cu ocazia Zilei Internaționale a Animalelor fără Stăpân, centrul de pe strada "
            "Bobâlnei nr. 65 a fost deschis în data de 04.04.2024 între orele 10:00 și 20:00, "
            "precum și sâmbătă, 6 aprilie, între orele 10:00 și 14:00, pentru întâlnirea cu "
            "câinii din adăpost și adopție."
        ),
        contact=None,
    ),
    dict(
        title="Ziua internațională a animalelor fără stăpân",
        starts_at=datetime(2018, 4, 4, 10, 0, tzinfo=timezone.utc),
        date_label="2018-04-04",
        tag="Arhivă 2018",
        location="Str. Bobâlnei, nr. 65",
        description=(
            "În data de 04.04.2018 (program 10:00–20:00), la centru erau adăpostiți 280 de câini "
            "fără stăpân. Evenimentul a fost organizat în colaborare cu Asociația de protecție a "
            "animalelor NUCA, care a oferit un kit de adopție cadou tuturor câinilor adoptați în "
            "ziua respectivă."
        ),
        contact=None,
    ),
    dict(
        title="Ziua internațională a animalelor fără stăpân",
        starts_at=datetime(2017, 4, 4, 10, 0, tzinfo=timezone.utc),
        date_label="2017-04-04",
        tag="Arhivă 2017",
        location="Cluj-Napoca, Str. Bobâlnei, nr. 65",
        description=(
            "În data de 04.04.2017, între orele 10:00 și 20:00, centrul a fost deschis în "
            "colaborare cu ONG-uri de protecția animalelor din Cluj, care au oferit un cadou la "
            "adoptarea unui câine. La acel moment, 200 de câini așteptau în adăpost o familie."
        ),
        contact=None,
    ),
    dict(
        title="Inaugurarea unui nou adăpost de 60 locuri a Centrului de Gestionare a Câinilor fără Stăpân",
        starts_at=datetime(2014, 8, 13, 10, 0, tzinfo=timezone.utc),
        date_label="2014-08-13",
        tag="Arhivă 2014",
        location="Cluj-Napoca",
        description=None,
        contact=None,
    ),
]


def _get_or_create_event(db: Session, spec: dict, created_by: User | None) -> Event:
    ev = db.scalar(select(Event).where(Event.title == spec["title"], Event.starts_at == spec["starts_at"]))
    if not ev:
        ev = Event(created_by_id=created_by.id if created_by else None, **spec)
        db.add(ev)
    else:
        for key, value in spec.items():
            setattr(ev, key, value)
    return ev


def seed(db: Session) -> None:
    users = {u["email"]: _get_or_create_user(db, u) for u in USERS}
    dogs = {spec["name"]: _get_or_create_dog(db, spec) for spec in DOGS}
    db.flush()

    admin = users["admin@example.com"]
    for spec in EVENTS:
        _get_or_create_event(db, spec, admin)

    ana, mihai = users["ana@example.com"], users["mihai@example.com"]
    rex, max_dog, nero = dogs["Rex"], dogs["Max"], dogs["Nero"]
    if not db.scalar(select(AdoptionRequest).where(
            AdoptionRequest.user_id == ana.id, AdoptionRequest.dog_id == rex.id)):
        db.add(AdoptionRequest(user_id=ana.id, dog_id=rex.id, message="Ne-ar plăcea să îl cunoaștem pe Rex."))
    if not db.scalar(select(AdoptionRequest).where(
            AdoptionRequest.user_id == mihai.id, AdoptionRequest.dog_id == max_dog.id)):
        db.add(AdoptionRequest(
            user_id=mihai.id,
            dog_id=max_dog.id,
            status=RequestStatus.APPROVED,
            reviewed_by_id=admin.id,
            message="Avem curte mare și experiență cu câini energici.",
        ))
    if not db.scalar(select(AdoptionRequest).where(
            AdoptionRequest.user_id == mihai.id, AdoptionRequest.dog_id == nero.id)):
        db.add(AdoptionRequest(
            user_id=mihai.id,
            dog_id=nero.id,
            status=RequestStatus.REJECTED,
            reviewed_by_id=admin.id,
            message="Cerere anterioară de test.",
        ))

    maya = dogs["Maya"]
    if not db.scalar(select(SuccessStory).where(SuccessStory.dog_id == maya.id)):
        db.add(SuccessStory(
            dog_id=maya.id,
            title="Maya și-a găsit familia în Cluj-Napoca!",
            body=(
                "După luni petrecute în boxa A08, Maya a plecat acasă alături de o familie "
                "care o răsfață zilnic cu plimbări în parc. Este dovada vie că fiecare câine "
                "din adăpost merită o a doua șansă."
            ),
            published=True,
        ))

    medical_seed = [
        ("Bruno", date(2025, 11, 10), "Vaccinare", "Vaccin polivalent + antirabic anual, tolerat excelent."),
        ("Bruno", date(2026, 4, 2), "Consultație", "Evaluare articulații senior; recomandat mers ușor fără scări."),
        ("Nero", date(2021, 2, 5), "Sterilizare", "Intervenție de sterilizare efectuată fără complicații."),
        ("Nero", date(2025, 9, 18), "Vaccinare", "Rapel anual antirabic și polivalent la zi."),
        ("Nero", date(2026, 6, 12), "Deparazitare", "Deparazitare internă + externă completă."),
        ("Thor", date(2023, 1, 15), "Microcipare", "Microcipat și înregistrat în sistemul R.E.C.S."),
        ("Thor", date(2026, 3, 20), "Vaccinare", "Vaccinare anuală efectuată; clinic sănătos."),
        ("Bella", date(2019, 7, 10), "Sterilizare", "Sterilizare și microcipare la intrarea în adăpost."),
        ("Bella", date(2026, 5, 4), "Consultație", "Control general senior, stare bună."),
        ("Pufi", date(2026, 10, 12), "Deparazitare", "Prima deparazitare internă + externă pentru pui."),
        ("Pufi", date(2026, 11, 1), "Vaccinare", "Schema inițială de vaccinare începută."),
        ("Max", date(2025, 5, 3), "Sterilizare", "Sterilizat, microcipat și înregistrat R.E.C.S."),
        ("Rex", date(2026, 2, 14), "Vaccinare", "Vaccin polivalent + antirabic."),
        ("Luna", date(2026, 3, 9), "Deparazitare", "Deparazitare internă și externă."),
        ("Maya", date(2023, 6, 1), "Sterilizare", "Sterilizată, vaccinată și microcipată înainte de adopție."),
    ]
    for dog_name, rec_date, rec_type, notes in medical_seed:
        dog = dogs.get(dog_name)
        if not dog:
            continue
        exists = db.scalar(select(MedicalRecord.id).where(
            MedicalRecord.dog_id == dog.id,
            MedicalRecord.record_date == rec_date,
            MedicalRecord.type == rec_type,
        ))
        if not exists:
            db.add(MedicalRecord(
                dog_id=dog.id,
                recorded_by_id=admin.id,
                record_date=rec_date,
                type=rec_type,
                notes=notes,
            ))
    db.flush()


def main() -> None:
    from database.session import session_scope

    with session_scope() as db:
        seed(db)
    print("Seed complete (safe to re-run).")
    print(f"  admin  -> admin@example.com / {ADMIN_PASSWORD}")
    print(f"  client -> ana@example.com   / {CLIENT_PASSWORD}")


if __name__ == "__main__":
    main()
