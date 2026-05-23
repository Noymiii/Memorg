"""
Text extraction + chunking pipeline.

1. Extract raw text from PDF or TXT files.
2. Split text into overlapping chunks for embedding.
"""
import io
from PyPDF2 import PdfReader
from app.config import CHUNK_SIZE, CHUNK_OVERLAP


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Read all pages from a PDF and concatenate their text."""
    reader = PdfReader(io.BytesIO(file_bytes))
    pages = [page.extract_text() or "" for page in reader.pages]
    return "\n\n".join(pages)


def extract_text(file_bytes: bytes, filename: str) -> str:
    """Route to the correct extractor based on file extension."""
    ext = filename.rsplit(".", 1)[-1].lower()
    if ext == "pdf":
        return extract_text_from_pdf(file_bytes)
    elif ext == "txt":
        return file_bytes.decode("utf-8", errors="replace")
    else:
        raise ValueError(f"Unsupported file type: .{ext}")


def chunk_text(text: str) -> list[str]:
    """
    Split text into overlapping chunks of maximum CHUNK_SIZE characters,
    with CHUNK_OVERLAP overlap.
    Respects word boundaries (spaces/newlines) to prevent splitting words in half.
    """
    import re
    # Normalize spaces (e.g. multiple spaces -> single space, keeping newlines)
    text = re.sub(r'[ \t]+', ' ', text)
    # Limit consecutive newlines to maximum of 2
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = text.strip()

    if not text:
        return []

    chunks = []
    start = 0
    text_len = len(text)

    while start < text_len:
        end = start + CHUNK_SIZE
        if end >= text_len:
            chunks.append(text[start:].strip())
            break
        
        # Look back from the target end to find a split point
        split_point = -1
        search_start = max(start, end - CHUNK_OVERLAP)
        search_range = text[search_start:end]
        
        # Try splitting at double newline
        double_nl_idx = search_range.rfind('\n\n')
        if double_nl_idx != -1:
            split_point = search_start + double_nl_idx + 2
        else:
            # Try splitting at single newline
            nl_idx = search_range.rfind('\n')
            if nl_idx != -1:
                split_point = search_start + nl_idx + 1
            else:
                # Try splitting at space
                space_idx = search_range.rfind(' ')
                if space_idx != -1:
                    split_point = search_start + space_idx + 1

        if split_point == -1 or split_point <= start:
            split_point = end

        chunk = text[start:split_point].strip()
        if chunk:
            chunks.append(chunk)

        # Advance start, accounting for overlap
        next_start = split_point - CHUNK_OVERLAP
        if next_start <= start:
            start = split_point
        else:
            start = next_start

    return chunks

