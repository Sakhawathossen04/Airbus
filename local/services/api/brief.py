"""Optional loopback-only Ollama generation with a factual fallback."""

import os, json, urllib.request


def draft(report):
    model = os.getenv("AERO_OLLAMA_MODEL")
    fallback = {
        "mode": "template",
        "text": report["Executive"] + "\n" + report["Engineering"],
    }
    if not model:
        return fallback
    facts = {key: report[key] for key in ["Executive", "Engineering"]}
    body = json.dumps(
        dict(
            model=model,
            stream=False,
            prompt="Draft two plain English sentences about this simulation using only the facts supplied. Preserve amounts, dates and decision status. "
            + json.dumps(facts),
        )
    ).encode()
    try:
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open(
            urllib.request.Request(
                "http://127.0.0.1:11434/api/generate",
                data=body,
                headers={"Content-Type": "application/json"},
            ),
            timeout=30,
        ) as r:
            result = json.load(r)["response"].strip()
        if result:
            return {
                "mode": "local model, review required",
                "text": result[:1500],
                "sources": facts,
            }
    except (ValueError, KeyError, OSError, TypeError, AttributeError):
        pass
    return fallback
