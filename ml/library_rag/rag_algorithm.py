"""
Чат бо китобхонаи AI — нусхаи содиқи Python-ии RAG-и ВОҚЕИИ production
(supabase/functions/library-chat/index.ts +
 supabase/functions/_shared/libraryRetrieval.ts).

Ин RAG (Retrieval-Augmented Generation)-и ҳақиқист, на муҳаррики қоидавӣ —
дар инҷо LLM ҳақиқатан ҷавоби ниҳоиро менависад, бар хилофи холгузори
хобгоҳ. Аммо нисфи бозёбӣ (кадом порчаҳои кадом китобҳо ба LLM нишон дода
мешаванд) 100% детерминистӣ ва санҷидашаванда аст, ва як филтри сахти пас
аз генератсия кафолат медиҳад, ки LLM ҳеч гоҳ манбаъеро иқтибос карда
наметавонад, ки воқеан ба он дода нашудааст.

Марҳилаҳо (айнан мувофиқи системаи воқеӣ):
  1. РАМЗГУЗОРӢ (EMBED): саволи корбар бо ҲАМОН модели рамзгузорӣ, ки ҳар
     порчаи китоб ҳангоми ингест бо он рамзгузорӣ шудааст (провайдери
     дохилии UMS-Мустақим, 768 андоза) — то савол ва порчаҳо дар як фазои
     вектор бошанд.
  2. ДУ ҶУСТУҶӮИ мустақил дар `book_chunks` ҳамзамон:
       а) СЕМАНТИКӢ — pgvector cosine similarity (функсияи SQL-и
          `match_book_chunks`): 1 - масофаи cosine, ҳадаф > 0.3, беҳтарин 15.
       б) КАЛИДВОЖАВӢ — ҷустуҷӯи пурраи матни Postgres (функсияи
          `search_book_chunks_text`): ts_rank(content_tsv,
          plainto_tsquery(савол)), беҳтарин 15.
     Иҷрои ҳарду ҳамеша, ба ҷои бозгашт ба калидвожа танҳо вақте ки
     семантикӣ ҳеч чиз наёфт, маънои онро дорад, ки як мувофиқати дақиқи
     калима, ки embedding заифе аз даст додааст, боз ҳам пайдо мешавад, ва
     баръакс.
  3. ЯКҶОЯКУНӢ (FUSE) — ду рӯйхати рутбабандишуда бо Reciprocal Rank Fusion
     (RRF, k=60) якҷоя карда мешаванд — усули бе миқёси холе, ки ду
     рӯйхати мустақил-рутбабандишударо якҷоя мекунад: холи якҷояшудаи ҳар
     порча sum(1 / (k + рутба_дар_ҳар_рӯйхат + 1)) дар байни ҳар рӯйхате,
     ки он дар он ҷо пайдо мешавад. Беҳтарин 8 порча боқӣ мемонад.
  4. СОХТАНИ КОНТЕКСТ: ҳамин 8 порча, ҳар кадом бо тамға "[n] КИТОБ → Боб →
     Саҳифа", ягона маводи дохили system prompt мешаванд — модел дастур
     мегирад, ки ТАНҲО аз онҳо ҷавоб диҳад ва дар ҳар ҷумла [n] иқтибос
     кунад.
  5. ГЕНЕРАТСИЯ: UMS-Мустақим (асосӣ) ё UMS-Эҳтиётӣ (эҳтиёт, агар аввалӣ
     хато диҳад) ҷавобро дар муқобили ҳамин контекст + 6 паёми охирини
     сӯҳбат менависад.
  6. ТОЗАКУНӢ (SANITIZE): ҳар тамғаи [n], ки модел навиштааст, вале n яке
     аз 8 порчаи воқеан гирифташуда нест, тоза карда мешавад — кафолати
     сахт бар зидди иқтибоси сохта, новобаста аз он ки модел дастурро
     риоя кардааст ё не.

Ҳама то марҳилаи 4 дар поён айнан татбиқ шудааст ва бе интернет бо
маълумоти сунъӣ иҷрошаванда аст. Марҳилаи 5 (занги воқеии UMS-Мустақим/
UMS-Эҳтиётӣ) ҳамчун функсияи ивазшаванда гузошта шудааст — барои воқеӣ
кардани он, як занги ҳақиқии API пайваст кунед; демои поён як stub
истифода мебарад, ки танҳо порчаи болоиро иқтибос мекунад, то тамоми масир
то охир иҷро шавад.
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass
from typing import Callable


# ── Сохти маълумот: як порчаи китоб, тавре ки дар book_chunks захира мешавад ─
@dataclass
class Chunk:
    id: str
    book_title: str
    book_author: str | None
    chapter_title: str | None
    page_number: int | None
    content: str
    embedding: list[float]           # пешакӣ ҳисобшуда ҳангоми ингест (провайдери дохилии UMS-Мустақим, 768-андоза дар production)


# ── Марҳилаи 1: рамзгузорӣ (ивазшаванда — демо як ҷойгузини оддии
#    bag-of-words истифода мебарад, то ин файл бе калиди API кор кунад;
#    барои дурустии production як занги воқеии провайдери рамзгузорӣ
#    пайваст кунед) ──
def toy_embed(text: str, dim: int = 32) -> list[float]:
    """НА модели воқеии рамзгузорӣ — як вектори bag-of-words-и
    hash-асосии детерминистӣ, танҳо то ин файл мустақилона бе калиди API
    иҷро шавад. Дар production ин марҳила провайдери дохилии
    UMS-Мустақим ("embedding-001", 768 андоза) аст."""
    vec = [0.0] * dim
    for word in re.findall(r"\w+", text.lower()):
        vec[hash(word) % dim] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def cosine_similarity(a: list[float], b: list[float]) -> float:
    """1 - масофаи cosine, айнан он чи match_book_chunks тавассути
    оператори pgvector-и `<=>` ҳисоб мекунад: `1 - (bc.embedding <=>
    query_embedding)`."""
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1.0
    nb = math.sqrt(sum(y * y for y in b)) or 1.0
    return dot / (na * nb)


# ── Марҳилаи 2а: бозёбии семантикӣ — айнан мувофиқи match_book_chunks SQL ────
def semantic_search(chunks: list[Chunk], query_embedding: list[float],
                     top_n: int = 15, threshold: float = 0.3) -> list[tuple[Chunk, float]]:
    scored = [(c, cosine_similarity(c.embedding, query_embedding)) for c in chunks]
    scored = [(c, s) for c, s in scored if s > threshold]
    scored.sort(key=lambda cs: cs[1], reverse=True)
    return scored[:top_n]


# ── Марҳилаи 2б: бозёбии калидвожавӣ — тахмини
#    ts_rank(content_tsv, plainto_tsquery(question))-и search_book_chunks_text ─
def keyword_search(chunks: list[Chunk], question: str, top_n: int = 15) -> list[tuple[Chunk, float]]:
    """Ҷойгузини соддашудаи ts_rank-и Postgres: басомади вожаҳои саволи
    корбар дар дохили порча, нормализатсияшуда аз рӯи дарозии порча.
    ts_rank-и воқеӣ инчунин наздикии/ҷои вожаҳоро вазн мекунад — ин
    тасвирист, на айнан бит ба бит, бар хилофи марҳилаи якҷоякунии RRF дар
    поён, ки ОН айнан аст."""
    terms = set(re.findall(r"\w+", question.lower()))
    scored = []
    for c in chunks:
        words = re.findall(r"\w+", c.content.lower())
        if not words:
            continue
        hits = sum(1 for w in words if w in terms)
        if hits == 0:
            continue
        rank = hits / math.sqrt(len(words))     # TF-и хоми нормализатсияшуда аз рӯи дарозӣ
        scored.append((c, rank))
    scored.sort(key=lambda cs: cs[1], reverse=True)
    return scored[:top_n]


# ── Марҳилаи 3: Reciprocal Rank Fusion — нусхаи АЙНАНИ fuseRRF() ─────────────
def fuse_rrf(semantic: list[tuple[Chunk, float]], keyword: list[tuple[Chunk, float]],
             k: int = 60, top_n: int = 8) -> list[Chunk]:
    """Формулаи айнан монанд ба fuseRRF()-и libraryRetrieval.ts: холи ҳар
    порча ин ҷамъи 1/(k + рутба + 1) дар байни ҳар рӯйхате, ки он дар он
    пайдо мешавад (рутба — мавқеи 0-индексшуда дар ҳамон рӯйхат) аст,
    новобаста аз миқёси холи хоми ду рӯйхат — RRF ҳеч гоҳ ба рақами
    similarity/ts_rank-и зерин нигоҳ намекунад, танҳо ба РУТБА, ва маҳз ҳамин
    имкон медиҳад, ки як рӯйхати cosine similarity ва як рӯйхати ts_rank
    воқеан якҷоя шаванд."""
    scores: dict[str, float] = {}
    by_id: dict[str, Chunk] = {}
    for idx, (c, _) in enumerate(semantic):
        scores[c.id] = scores.get(c.id, 0.0) + 1 / (k + idx + 1)
        by_id[c.id] = c
    for idx, (c, _) in enumerate(keyword):
        scores[c.id] = scores.get(c.id, 0.0) + 1 / (k + idx + 1)
        by_id[c.id] = c
    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    return [by_id[cid] for cid, _ in ranked[:top_n]]


# ── Марҳилаи 4: сохтани блоки контексти рақамдор, ки ба LLM дода мешавад ─────
def build_context(chunks: list[Chunk]) -> str:
    blocks = []
    for i, c in enumerate(chunks, start=1):
        header = f'[{i}] КИТОБ: "{c.book_title}"'
        if c.book_author:
            header += f" ({c.book_author})"
        if c.chapter_title:
            header += f" → {c.chapter_title}"
        if c.page_number:
            header += f" → саҳ. {c.page_number}"
        blocks.append(f"{header}\n{c.content}")
    return "\n\n---\n\n".join(blocks)


# ── Марҳилаи 5: генератсия — ивазшаванда; системаи воқеӣ UMS-Мустақим сипас UMS-Эҳтиётӣ мезанад ─
def stub_generate(question: str, context_chunks: list[Chunk]) -> str:
    """Ҷойгузини занги воқеии провайдери дохилии AI. Онро бо як занги
    ҳақиқии LLM иваз кунед, то зинда шавад — боқимонди масир (бозёбӣ,
    якҷоякунӣ, тозакунӣ) аз он чи ин функсияро пур мекунад таъсир
    намегирад."""
    if not context_chunks:
        return "Дар китобҳои интихобшуда ҷавоб ёфт нашуд."
    top = context_chunks[0]
    return f"Аз рӯи манбаъ [1]: {top.content[:160]}... [99]"   # [99] = қасдан сохта, барои нишон додани тозакунӣ


# ── Марҳилаи 6: тоза кардани ҳар тамғаи иқтибосе, ки порчаи воқеии
#    гирифташуда нест ───────────────────────────────────────────────────────
def sanitize_citation_markers(answer: str, max_index: int) -> str:
    """Нусхаи АЙНАНИ sanitizeCitationMarkers(): ҳар [n] бо n берун аз
    [1, max_index] нест карда мешавад — кафолати сахт бар зидди он ки LLM
    манбаъеро иқтибос кунад, ки ба он воқеан дода нашудааст, новобаста аз
    он ки модел дастурро пайравӣ кардааст."""
    def repl(m: re.Match) -> str:
        n = int(m.group(1))
        return m.group(0) if 1 <= n <= max_index else ""
    return re.sub(r"\[(\d+)\]", repl, answer)


# ── Тамоми масир, аз аввал то охир ───────────────────────────────────────────
def library_chat(question: str, chunks: list[Chunk],
                  embed_fn: Callable[[str], list[float]] = toy_embed,
                  generate_fn: Callable[[str, list[Chunk]], str] = stub_generate) -> dict:
    q_embedding = embed_fn(question)
    semantic = semantic_search(chunks, q_embedding)
    keyword = keyword_search(chunks, question)
    fused = fuse_rrf(semantic, keyword)

    search_mode = (
        "hybrid" if semantic and keyword else
        "semantic" if semantic else
        "keyword" if keyword else
        "none"
    )
    if not fused:
        return {"answer": "Дар китобҳои интихобшуда ҷавоб ёфт нашуд.", "citations": [], "search_mode": search_mode}

    raw_answer = generate_fn(question, fused)
    clean_answer = sanitize_citation_markers(raw_answer, max_index=len(fused))
    citations = [{"n": i + 1, "book_title": c.book_title, "page": c.page_number} for i, c in enumerate(fused)]
    return {"answer": clean_answer, "citations": citations, "search_mode": search_mode, "context": build_context(fused)}


# ── Демо — намунаи иҷрошаванда ва мустақил ───────────────────────────────────
if __name__ == "__main__":
    raw_chunks = [
        ("Алгебра — синфи 10", "Мирзаахмедов М.А.", "Боби 1. Функсияҳо", 5,
         "Функсияи квадратӣ дар намуди y = ax^2 + bx + c муоина мешавад, дар он a, b, c адади ҳақиқӣ ва a ноаён нест."),
        ("Алгебра — синфи 9", "Алимов Ш.А.", "Прогрессияи арифметикӣ", 154,
         "Формулаи аъзои n-уми прогрессияи арифметикӣ: a_n = a_1 + (n-1)d, дар он d фарқи прогрессия аст."),
        ("Информатика — синфи 10", None, "Қисми 2", 33,
         "Ба катаки формула муроҷиат кардан барои ҳисоб кардани маблағи чандин катак дар Excel истифода мешавад."),
    ]
    chunks = [
        Chunk(id=f"c{i}", book_title=t, book_author=a, chapter_title=ch, page_number=p,
              content=text, embedding=toy_embed(f"{t} {ch} {text}"))
        for i, (t, a, ch, p, text) in enumerate(raw_chunks)
    ]

    result = library_chat("Формулаи функсияи квадратӣ чист?", chunks)
    print("режими ҷустуҷӯ:", result["search_mode"])
    print("ҷавоб:", result["answer"])
    print("иқтибосҳо:", result["citations"])
