#!/usr/bin/env python3
"""Submit a deliberately reviewed local ComfyUI API-format graph. No cloud endpoint."""
import argparse, json, pathlib, urllib.request, urllib.error, uuid, time

BASE = "http://127.0.0.1:8188"
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise RuntimeError("Redirect blocked")
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
def call(path, payload=None):
    raw = None if payload is None else json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(BASE + path, data=raw, headers={"Content-Type": "application/json"})
    with OPENER.open(req, timeout=30) as r:
        return json.load(r)
def validate(graph, info):
    if not isinstance(graph, dict) or not 1 <= len(graph) <= 100:
        raise ValueError("Export a bounded API-format workflow, not the editor format.")
    for key, node in graph.items():
        if not isinstance(key, str) or not key.isdecimal() or not isinstance(node, dict):
            raise ValueError("Invalid graph")
        name = node.get("class_type")
        if not isinstance(name, str) or name not in info or not isinstance(node.get("inputs"), dict):
            raise ValueError("Unknown or invalid node")
        if info[name].get("api_node") or name.lower().startswith(("api", "cloud")):
            raise ValueError("External API node blocked: " + name)
    return True
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workflow", nargs="?", type=pathlib.Path)
    parser.add_argument("--submit", action="store_true", help="Explicitly queue the reviewed graph")
    parser.add_argument("--wait", type=int, default=0, help="Poll up to this many seconds")
    a = parser.parse_args()
    if not a.workflow:
        call("/system_stats")
        print("Local ComfyUI reachable; no generation started.")
        return
    if a.workflow.stat().st_size > 1000000:
        raise ValueError("Workflow too large")
    graph = json.loads(a.workflow.read_text(encoding="utf-8"))
    validate(graph, call("/object_info"))
    if not a.submit:
        print("Graph checked; no generation started. Review node provenance, then use --submit.")
        return
    result = call("/prompt", {"prompt": graph, "client_id": str(uuid.uuid4())})
    prompt_id = str(uuid.UUID(result["prompt_id"]))
    print("Queued:", prompt_id, flush=True)
    deadline = time.monotonic() + min(max(a.wait, 0), 7200)
    while time.monotonic() < deadline:
        record = call("/history/" + prompt_id).get(prompt_id)
        if record:
            state = record.get("status", {}).get("status_str", "unknown")
            print("Status:", state)
            print(json.dumps(record.get("outputs", {}), ensure_ascii=False))
            if state != "success": raise SystemExit(2)
            return
        time.sleep(3)
    print("No completed result confirmed. Check ComfyUI queue; do not blindly retry.")
if __name__ == "__main__":
    main()
