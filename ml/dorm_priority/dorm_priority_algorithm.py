"""
Алгоритми холгузории афзалияти хобгоҳ — нусхаи содиқи Python-ии муҳаррики
ВОҚЕИИ production (supabase/functions/dorm-priority-score/index.ts,
ENGINE_VERSION "dorm-priority-1.0.0").

Ин НА модели омӯзиши мошинӣ аст. Дар масири холгузорӣ ҳеҷ омӯзиш, ҳеҷ
шабакаи асабӣ, ҳеҷ LLM нест. Ин як **муҳаррики қоидавии вазнӣ** (rule
engine)-и детерминистӣ ва сиёсат-муайяншуда аст — ҳар рақаме, ки донишҷӯ
мегирад, метавонад то арзиши танзимшуда аз тарафи админ (дар
`dorm_priority_policies`) ва як далели хоми дар бораи ҳамон донишҷӯ пайгирӣ
шавад. Иҷрои такрории он бо ҳамон вуруд ҳамеша ҳамон натиҷаро медиҳад.

Чаро чунин сохта шудааст (мувофиқи ҳадафҳои худи системаи воқеӣ):
  - ШАФФОФ: ҳар холи додашуда як сабаби якхатта дорад.
  - САНҶИДАШАВАНДА: ҳеҷ чиз дар дохили вазни модел, ки касе бубинад
    наметавонад, пинҳон нест.
  - АДОЛАТНОК АЗ ТАРҲ: ҷинс ҳеҷ гоҳ ҳамчун омили холгузорӣ истифода
    намешавад (танҳо алоҳида барои тақсими бино истифода мешавад) ва як
    санҷиши адолат баъдан фарқи калони холи байни ҷинсҳоро байрақ мекунад.
  - Ягона чизи "AI"-и он ин аст, ки қарори ғайрирасмии як корманд бо як
    формулаи возеҳу версиядор иваз мекунад, ки ҳама метавонанд бубинанд.

Марҳилаҳо (мувофиқи қисмҳои рақамдори edge function 1-6):
  1. СИЁСАТ (POLICY) — боргирии конфигуратсияи фаъоли вазн/қоида.
  2. МАЪЛУМОТ (DATA) — боргирии дархостҳои кушодаи хобгоҳ + донишҷӯи ҳар яке.
  3. ҶУҒРОФӢ (GEOSPATIAL) — ёфтани масофа/вақти роҳ аз суроғаи хонагии
     донишҷӯ то кампус (масофаи бузургдоираи Haversine, бе API-и харита —
     мувофиқи "gazetteer"-и дохилии суроғаҳо).
  4. ХОЛГУЗОРӢ (SCORING) — табдили ҳар далели хом ба хол тавассути формулаи
     вазнии компонент ба компонент.
  5. АДОЛАТ (FAIRNESS) — муқоисаи холи миёна дар байни ҷинсҳо, байрақ агар
     фарқ хеле калон бошад.
  6. ТАВСИЯ (RECOMMEND) — танҳо маслиҳатист ("recommend_allocate" /
     "recommend_waitlist" / "recommend_review" / "not_eligible" /
     "insufficient_data") — қарори воқеиро инсон (dormitory_manager) мекунад.
"""
from __future__ import annotations

import json
import math
import ssl
import time
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from typing import Any

# Насби python.org барои macOS баъзан бо сертификатҳои системавии SSL
# пайваст намешавад (хатогии "CERTIFICATE_VERIFY_FAILED" маъмул аст, ки
# ба ин алгоритм ҳеч алоқа надорад). Агар пакети `certifi` насб шуда
# бошад, аз он истифода мебарем — вагарна контексти пешфарзи SSL.
try:
    import certifi
    _SSL_CONTEXT = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    _SSL_CONTEXT = ssl.create_default_context()


# ── 0. Геокодинги воқеӣ (қабати нав) ─────────────────────────────────────────
# Системаи воқеӣ (resolveGeo() дар index.ts) танҳо як ҷадвали дастии 29-сатра
# (dorm_geo_points — марказҳои шаҳру ноҳияҳои Тоҷикистон) дорад: агар суроғаи
# донишҷӯ бо ягон номи он мувофиқат накунад — натиҷа UNKNOWN мешавад ва он
# компонент 0 хол мегирад. Дар поён як қабати ИЛОВАГӢ (на ивазкунанда) татбиқ
# шудааст: аввал ҳамон gazetteer-и дохилӣ (ройгон, фаврӣ) санҷида мешавад;
# танҳо агар мувофиқат наёбад, ба **Nominatim** (геокодери ройгони
# OpenStreetMap, бе калиди API) муроҷиат мешавад. Ин воқеан аз шабака дархост
# мефиристад — на симулятсия.
_NOMINATIM_USER_AGENT = "SmartUMS-DormPriority-Reference/1.0 (educational demo)"
_last_nominatim_call = 0.0
_geocode_cache: dict[str, tuple[float, float] | None] = {}


def geocode_address_nominatim(address: str, country: str = "Тоҷикистон") -> tuple[float, float] | None:
    """Аз Nominatim (геокодери ройгони OpenStreetMap) координатаи воқеиро
    мепурсад. Сиёсати истифодаи Nominatim талаб мекунад: User-Agent-и
    муайянкунанда (дар боло гузошта шудааст) ва на бештар аз 1 дархост дар
    як сония — ҳарду дар поён риоя карда шудааст. Дар хатогӣ (шабака нест,
    coshт нашуд) — None бармегардонад, на истисно (то боқимонда алгоритм
    вайрон нашавад)."""
    global _last_nominatim_call
    elapsed = time.monotonic() - _last_nominatim_call
    if elapsed < 1.0:
        time.sleep(1.0 - elapsed)
    query = urllib.parse.urlencode({"q": f"{address}, {country}", "format": "json", "limit": 1})
    url = f"https://nominatim.openstreetmap.org/search?{query}"
    req = urllib.request.Request(url, headers={"User-Agent": _NOMINATIM_USER_AGENT})
    _last_nominatim_call = time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=10, context=_SSL_CONTEXT) as resp:
            results = json.loads(resp.read().decode("utf-8"))
    except Exception:
        return None
    if not results:
        return None
    return float(results[0]["lat"]), float(results[0]["lon"])


def resolve_address(address: str, gazetteer: dict[str, tuple[float, float]]) -> tuple[float, float] | None:
    """Нусхаи васеъшудаи resolveGeo()-и воқеӣ: аввал gazetteer-и дохилӣ
    (калидвожа дар матни суроға ҷустуҷӯ мешавад), баъд — агар ёфт нашуд —
    Nominatim. Натиҷа кэш карда мешавад (бо худи суроғаи хом ҳамчун калид),
    то ҳамон суроға дигар ҳеч гоҳ дуюм дархости шабакавӣ талаб накунад."""
    norm = address.lower()
    for key, coords in gazetteer.items():
        if key in norm:
            return coords
    if address in _geocode_cache:
        return _geocode_cache[address]
    coords = geocode_address_nominatim(address)
    _geocode_cache[address] = coords
    return coords


# ── 1. Ҷуғрофӣ: масофаи бузургдоираи Haversine ───────────────────────────────
def haversine_km(a_lat: float, a_lng: float, b_lat: float, b_lng: float) -> float:
    """Масофаи бузургдоира байни ду нуқтаи lat/lng, бо километр.
    Айнан мувофиқи haversineKm()-и index.ts — ҳамон доимии R=6371."""
    R = 6371.0
    d_lat = math.radians(b_lat - a_lat)
    d_lng = math.radians(b_lng - a_lng)
    s = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(a_lat)) * math.cos(math.radians(b_lat)) * math.sin(d_lng / 2) ** 2
    )
    return 2 * R * math.asin(math.sqrt(s))


# ── 2. Табдили арзиши хом ба нисбати 0-1 ────────────────────────────────────
def ramp(value: float, lo: float, hi: float, direction: str) -> float:
    """Интерполятсияи хаттии `value` дар байни [lo, hi], маҳдуд ба [0, 1].
    direction="lower_is_better" нисбатро баргардонад (масалан масофа:
    наздиктар = холи бештар). Айнан мувофиқи ramp()-и index.ts."""
    if hi == lo:
        return 0.0
    t = (value - lo) / (hi - lo)
    c = max(0.0, min(1.0, t))
    return 1 - c if direction == "lower_is_better" else c


# ── 3. Сохти сиёсат (он чи админ дар dorm_priority_policies танзим мекунад) ──
@dataclass
class ComponentDef:
    enabled: bool = False
    max_points: float = 0.0
    source: str = "MISSING"
    values: dict[str, float] = field(default_factory=dict)   # барои компонентҳои ҷадвали категорӣ
    min: float = 0.0
    max: float = 100.0
    direction: str = "higher_is_better"                      # ё "lower_is_better"


@dataclass
class Policy:
    version: int
    weights: dict[str, ComponentDef]                          # бо номи компонент калидшуда
    campus_lat: float | None
    campus_lng: float | None
    travel_speed_kmh: float | None
    eligibility: dict[str, bool]
    recommend_thresholds: dict[str, float]
    min_data_completeness: float = 0.5
    fairness_gap_threshold: float = 0.15


@dataclass
class Student:
    id: str
    first_name: str
    last_name: str
    gender: str | None
    course: int | None
    gpa: float | None
    social_category: str | None
    status: str
    address_lat: float | None          # аллакай геокодшуда, барои ин демо
    address_lng: float | None
    application_created_days_ago: float | None
    has_active_allocation: bool = False


# ── 4. Холгузории як дархост ──────────────────────────────────────────────────
@dataclass
class ComponentResult:
    key: str
    label: str
    raw_value: Any
    status: str          # "OK" | "UNKNOWN"
    points: float
    max_points: float
    detail: str


@dataclass
class ScoreResult:
    student_id: str
    total_score: float
    max_score: float
    components: list[ComponentResult]
    eligible: bool
    failures: list[str]
    data_completeness: float
    recommendation: str
    explanation: str


def score_application(policy: Policy, s: Student) -> ScoreResult:
    components: list[ComponentResult] = []

    def push(key: str, label: str, d: ComponentDef, raw: Any, ratio: float | None, detail: str) -> None:
        pts = 0.0 if ratio is None else round(ratio * d.max_points, 2)
        components.append(ComponentResult(
            key=key, label=label, raw_value=raw,
            status="UNKNOWN" if ratio is None else "OK",
            points=pts, max_points=d.max_points, detail=detail,
        ))

    # масофа / вақти роҳ — танҳо агар геокодшуда бошад
    geo_ok = s.address_lat is not None and s.address_lng is not None and policy.campus_lat is not None
    distance_km = travel_min = None
    if geo_ok:
        distance_km = haversine_km(s.address_lat, s.address_lng, policy.campus_lat, policy.campus_lng)
        if policy.travel_speed_kmh:
            travel_min = (distance_km / policy.travel_speed_kmh) * 60

    d_dist = policy.weights.get("distance_km")
    if d_dist and d_dist.enabled:
        ratio = None if distance_km is None else ramp(distance_km, d_dist.min, d_dist.max, d_dist.direction)
        push("distance_km", "Масофа то кампус", d_dist, distance_km, ratio,
             "Суроға геокод нашуд" if distance_km is None else f"{distance_km:.1f} км аз кампус")

    d_travel = policy.weights.get("travel_minutes")
    if d_travel and d_travel.enabled:
        ratio = None if travel_min is None else ramp(travel_min, d_travel.min, d_travel.max, d_travel.direction)
        push("travel_minutes", "Вақти тахминии роҳ", d_travel, travel_min, ratio,
             "Ҳисоб нашуд" if travel_min is None else f"{travel_min:.0f} дақиқа (тахминӣ)")

    # компонентҳои ҷадвали категорӣ (холи собит барои ҳар гурӯҳ, аз сиёсат)
    d_soc = policy.weights.get("social_category")
    if d_soc and d_soc.enabled:
        raw_pts = d_soc.values.get(s.social_category) if s.social_category else None
        ratio = None if raw_pts is None else (0 if d_soc.max_points == 0 else raw_pts / d_soc.max_points)
        push("social_category", "Категорияи иҷтимоӣ", d_soc, s.social_category, ratio,
             "Категория маълум нест" if s.social_category is None else f"Категория: {s.social_category}")

    d_course = policy.weights.get("course_year")
    if d_course and d_course.enabled:
        key = str(s.course) if s.course is not None else None
        raw_pts = d_course.values.get(key) if key else None
        ratio = None if raw_pts is None else (0 if d_course.max_points == 0 else raw_pts / d_course.max_points)
        push("course_year", "Курс", d_course, s.course, ratio,
             "Курс маълум нест" if s.course is None else f"Курси {s.course}")

    # компонентҳои интерполятсияи ҳамвор
    d_gpa = policy.weights.get("academic_gpa")
    if d_gpa and d_gpa.enabled:
        ratio = None if s.gpa is None else ramp(s.gpa, d_gpa.min, d_gpa.max, d_gpa.direction)
        push("academic_gpa", "GPA", d_gpa, s.gpa, ratio,
             "GPA маълум нест" if s.gpa is None else f"GPA: {s.gpa}")

    d_time = policy.weights.get("application_timing")
    if d_time and d_time.enabled:
        days = s.application_created_days_ago
        ratio = None if days is None else ramp(days, d_time.min, d_time.max, d_time.direction)
        push("application_timing", "Вақти пешниҳоди дархост", d_time, days, ratio,
             "Санаи дархост нест" if days is None else f"{days:.0f} рӯз пеш пешниҳод шудааст")

    total = round(sum(c.points for c in components), 2)
    max_score = round(sum(c.max_points for c in components), 2)
    known = sum(1 for c in components if c.status == "OK")
    completeness = round(known / len(components), 2) if components else 0.0

    # мувофиқат — қоидаҳои сахт, ҳеҷ гоҳ аз хол таъсир намегиранд
    failures = []
    if policy.eligibility.get("require_active_student") and s.status != "active":
        failures.append("Донишҷӯ ҳолати фаъол надорад")
    if policy.eligibility.get("require_no_active_allocation") and s.has_active_allocation:
        failures.append("Донишҷӯ аллакай ҷойи фаъоли хобгоҳ дорад")
    if policy.eligibility.get("require_gender_known") and not s.gender:
        failures.append("Ҷинс маълум нест (барои ҷудокунии биноҳо лозим)")
    eligible = len(failures) == 0

    # тавсия — танҳо маслиҳатист, ҳадафҳо аз сиёсат
    th = policy.recommend_thresholds
    if not eligible:
        recommendation = "not_eligible"
    elif completeness < policy.min_data_completeness:
        recommendation = "insufficient_data"
    elif "allocate" in th and total >= th["allocate"]:
        recommendation = "recommend_allocate"
    elif "waitlist" in th and total >= th["waitlist"]:
        recommendation = "recommend_waitlist"
    elif th:
        recommendation = "recommend_review"
    else:
        recommendation = "insufficient_data"

    name = f"{s.last_name} {s.first_name}".strip()
    lines = [f"{name or 'Донишҷӯ'} — холи умумӣ {total} аз {max_score} (қоидаи v{policy.version})."]
    for c in components:
        pts_str = f"{c.points}/{c.max_points} хол" if c.status == "OK" else f"НОМАЪЛУМ (0/{c.max_points})"
        lines.append(f"  • {c.label}: {pts_str} — {c.detail}")
    lines.append("Шартҳои мувофиқат иҷро шудаанд." if eligible else f"Мувофиқат нест: {'; '.join(failures)}")
    lines.append(f"Пуррагии маълумот: {completeness * 100:.0f}%. Тавсия маслиҳатист — қарори ниҳоӣ бо мудири хобгоҳ.")

    return ScoreResult(
        student_id=s.id, total_score=total, max_score=max_score, components=components,
        eligible=eligible, failures=failures, data_completeness=completeness,
        recommendation=recommendation, explanation="\n".join(lines),
    )


# ── 5. Санҷиши адолат дар тамоми гурӯҳи холгузоришуда ────────────────────────
def fairness_check(policy: Policy, results: list[ScoreResult], genders: dict[str, str | None]) -> dict:
    scored = [r for r in results if r.eligible]
    by_gender: dict[str, list[float]] = {}
    for r in scored:
        g = genders.get(r.student_id) or "unknown"
        by_gender.setdefault(g, []).append(r.total_score)
    means = {g: round(sum(v) / len(v), 2) for g, v in by_gender.items()}
    overall_max = max([r.max_score for r in results] + [1])
    gap = (max(means.values()) - min(means.values())) if len(means) > 1 else 0.0
    gap_ratio = round(gap / overall_max, 3)
    return {
        "cohort_size": len(results),
        "eligible_count": len(scored),
        "gender_mean_scores": means,
        "gender_gap_ratio": gap_ratio,
        "gender_gap_flag": gap_ratio > policy.fairness_gap_threshold,
        "gender_used_as_scoring_factor": "gender" in policy.weights,
    }


# ── Демо — намунаи иҷрошаванда ва мустақил ───────────────────────────────────
if __name__ == "__main__":
    # 0-ум: геокодинги воқеӣ — санҷиши зинда, на симулятсия
    gazetteer = {
        "душанбе": (38.5598, 68.7870),
        "кӯлоб": (37.9092, 69.7808),
        "данғара": (38.0958, 69.3308),
    }
    print("=== Геокодинг: gazetteer-и дохилӣ ва Nominatim (зинда) ===")
    for raw_address in ["Донишҷӯ дар Душанбе истиқомат мекунад", "Сарбанд", "Деҳаи ношиносе бе ном"]:
        coords = resolve_address(raw_address, gazetteer)
        source = "gazetteer" if any(k in raw_address.lower() for k in gazetteer) else "Nominatim (зинда)"
        print(f'  "{raw_address}" → {coords} (манбаъ: {source})')
    print("  (сатри 3-юм қасдан суроғаи вуҷуднадошта аст — то нишон диҳад,")
    print("   ки ҳатто геокодинги воқеӣ низ на ҳар суроғаро меёбад — маҳдудияти воқеӣ)")
    print()

    policy = Policy(
        version=3,
        campus_lat=38.5598, campus_lng=68.7870,   # маркази шаҳри Душанбе, тасвирӣ
        travel_speed_kmh=25,
        weights={
            "distance_km": ComponentDef(enabled=True, max_points=20, min=0, max=300, direction="lower_is_better"),
            "social_category": ComponentDef(enabled=True, max_points=15,
                                             values={"orphan": 15, "half_orphan": 10, "disabled": 15, "none": 0}),
            "academic_gpa": ComponentDef(enabled=True, max_points=15, min=2.0, max=5.0, direction="higher_is_better"),
            "course_year": ComponentDef(enabled=True, max_points=5, values={"1": 5, "2": 3, "3": 2, "4": 1}),
            "application_timing": ComponentDef(enabled=True, max_points=10, min=0, max=60, direction="higher_is_better"),
        },
        eligibility={"require_active_student": True, "require_no_active_allocation": True, "require_gender_known": True},
        recommend_thresholds={"allocate": 40, "waitlist": 25},
    )

    students = [
        Student("s1", "Аҳмад", "Раҳимов", "male", 1, 4.6, "orphan", "active", 39.0, 70.6, 12),
        Student("s2", "Зарина", "Каримова", "female", 2, 3.8, "none", "active", 38.9, 68.8, 3),
        Student("s3", "Далер", "Юсупов", "male", 3, 4.9, "half_orphan", "active", 37.2, 67.2, 45, has_active_allocation=True),
    ]

    results = [score_application(policy, s) for s in students]
    for r in results:
        print(r.explanation)
        print(f"  → тавсия: {r.recommendation}\n")

    genders = {s.id: s.gender for s in students}
    print("Адолат:", fairness_check(policy, results, genders))
