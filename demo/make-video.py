#!/usr/bin/env python3
"""Build the TriageLens demo video (video/triagelens-demo.mp4, ~2.5 min).

Frames are rendered with PIL at 1280x720. Terminal scenes show REAL output
captured from `npm test` and `node demo/local-demo.mjs` (files
demo/terminal-tests.txt and demo/terminal-demo.txt — excerpts only, labelled
as such). UI scenes are mock-ups rendered from the same verified sample data
and labelled on-screen as mock-ups, because no live Jira site exists yet
(deploy needs an Atlassian login — see docs/TESTING.md).

Requires: ffmpeg on PATH. Run: python3 demo/make-video.py
"""
import json
import os
import subprocess
import textwrap

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRAMES = os.path.join(ROOT, 'demo', 'frames')
os.makedirs(FRAMES, exist_ok=True)

W, H = 1280, 720
NAVY = (13, 27, 46)
NAVY2 = (24, 42, 69)
BLUE = (76, 154, 255)
WHITE = (255, 255, 255)
MUTED = (168, 184, 205)
GREEN = (54, 179, 126)
RED = (222, 53, 11)
ORANGE = (255, 139, 0)
YELLOW = (255, 196, 0)
LIGHT_BG = (244, 245, 247)
DARK_TEXT = (23, 43, 77)
GREY_TEXT = (107, 119, 140)

F_SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
F_SANS_B = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
F_MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'


def font(path, size):
    return ImageFont.truetype(path, size)


def wrap(draw, text, fnt, max_w):
    out = []
    for para in text.split('\n'):
        if not para.strip():
            out.append('')
            continue
        words, line = para.split(' '), ''
        for word in words:
            trial = (line + ' ' + word).strip()
            if draw.textlength(trial, font=fnt) <= max_w:
                line = trial
            else:
                if line:
                    out.append(line)
                line = word
        if line:
            out.append(line)
    return out


def base(bg=NAVY):
    img = Image.new('RGB', (W, H), bg)
    return img, ImageDraw.Draw(img)


def footer(draw, text):
    draw.text((48, H - 44), text, font=font(F_SANS, 18), fill=MUTED)


def title_card(fname, kicker, title, lines, dur):
    img, d = base()
    d.rectangle([0, 0, W, 10], fill=BLUE)
    d.text((64, 70), kicker, font=font(F_SANS_B, 26), fill=BLUE)
    y = 120
    for ln in wrap(d, title, font(F_SANS_B, 54), W - 128):
        d.text((64, y), ln, font=font(F_SANS_B, 54), fill=WHITE)
        y += 66
    y += 26
    for ln in lines:
        for wln in wrap(d, ln, font(F_SANS, 26), W - 128):
            d.text((64, y), wln, font=font(F_SANS, 26), fill=MUTED)
            y += 38
        y += 10
    footer(d, 'TriageLens  ·  Codegeist 2026  ·  Apps for Software Teams  ·  Best app with Atlassian MCP')
    img.save(os.path.join(FRAMES, fname))
    return (fname, dur)


def bullets_card(fname, kicker, title, bullets, dur):
    img, d = base()
    d.rectangle([0, 0, W, 10], fill=BLUE)
    d.text((64, 64), kicker, font=font(F_SANS_B, 24), fill=BLUE)
    d.text((64, 100), title, font=font(F_SANS_B, 44), fill=WHITE)
    y = 180
    for b in bullets:
        d.text((64, y), '▸', font=font(F_SANS_B, 26), fill=BLUE)
        for wln in wrap(d, b, font(F_SANS, 26), W - 200):
            d.text((104, y), wln, font=font(F_SANS, 26), fill=WHITE)
            y += 38
        y += 14
    footer(d, 'TriageLens  ·  Codegeist 2026')
    img.save(os.path.join(FRAMES, fname))
    return (fname, dur)


def terminal_card(fname, title, lines, dur, note='Real output — excerpt'):
    img, d = base((10, 14, 22))
    d.rectangle([0, 0, W, 10], fill=GREEN)
    d.text((48, 28), title, font=font(F_SANS_B, 28), fill=WHITE)
    d.text((48, 66), note, font=font(F_SANS, 18), fill=MUTED)
    # terminal window
    d.rounded_rectangle([48, 104, W - 48, H - 60], radius=12, fill=(16, 22, 34),
                        outline=(60, 75, 100), width=1)
    d.ellipse([70, 122, 84, 136], fill=RED)
    d.ellipse([92, 122, 106, 136], fill=YELLOW)
    d.ellipse([114, 122, 128, 136], fill=GREEN)
    d.text((150, 118), 'terminal — TriageLens', font=font(F_SANS, 18), fill=MUTED)
    y = 152
    mono = font(F_MONO, 19)
    for ln in lines:
        if y > H - 90:
            break
        for wln in wrap(d, ln, mono, W - 140):
            if y > H - 90:
                break
            color = GREEN if wln.startswith('$') else WHITE
            if 'Critical' in wln or '97' in wln:
                color = (255, 120, 90)
            d.text((70, y), wln, font=mono, fill=color)
            y += 26
    img.save(os.path.join(FRAMES, fname))
    return (fname, dur)


def read_lines(path):
    with open(path, encoding='utf-8') as f:
        return [ln.rstrip('\n') for ln in f]


def section(lines, marker):
    out, on = [], False
    for ln in lines:
        if marker in ln:
            on = True
            continue
        if on and ln.startswith('=== '):
            break
        if on:
            out.append(ln)
    return out


def short_lines(lines, limit=16):
    kept = [ln for ln in lines if ln.strip() and len(ln) <= 108 and ln.strip() not in ('{', '}', '},', '],', '[')]
    return kept[:limit]


# ---- verified sample data (matches src/risk.ts output on test/fixtures) ----
with open(os.path.join(ROOT, 'test', 'fixtures', 'issues.json'), encoding='utf-8') as f:
    ISSUES = json.load(f)
RANKED = [
    ('DEMO-101', 97, 'Critical', 'Payment webhook retries fail silently after deploy',
     'Highest · overdue 5d · unassigned · blocked'),
    ('DEMO-102', 39, 'Medium', 'Refactor checkout totals calculation',
     'High · 8d stale · no due date'),
    ('DEMO-105', 39, 'Medium', 'Archive old promo banners',
     'Low · 35d stale · unassigned · open 96d'),
    ('DEMO-104', 30, 'Medium', 'Migrate payment provider API keys',
     'Highest · due in 4d'),
    ('DEMO-103', 18, 'Low', 'Add empty-state copy to orders page',
     'Medium · due tomorrow'),
]
BAND_COLOR = {'Critical': RED, 'High': ORANGE, 'Medium': (0, 82, 204), 'Low': GREEN}


def board_card(fname, dur):
    img, d = base(LIGHT_BG)
    d.rectangle([0, 0, W, 64], fill=(255, 255, 255))
    d.rectangle([0, 64, W, 66], fill=(223, 225, 230))
    d.text((48, 18), 'Jira  ·  DEMO project', font=font(F_SANS_B, 22), fill=DARK_TEXT)
    d.text((W - 420, 18), 'TriageLens — Sprint Risk Board', font=font(F_SANS_B, 22), fill=(0, 82, 204))
    d.text((48, 84), 'Sprint risk briefing for DEMO: 5 open issues — 1 Critical, 0 High, 3 Medium, 1 Low.',
           font=font(F_SANS, 22), fill=DARK_TEXT)
    d.text((48, 116), 'Focus next: DEMO-101 — unblock or reassign first.  2 higher-risk issues have no owner.',
           font=font(F_SANS, 22), fill=GREY_TEXT)
    y = 158
    for key, score, band, summary, why in RANKED:
        d.rounded_rectangle([48, y, W - 48, y + 78], radius=10, fill=(255, 255, 255),
                            outline=(223, 225, 230), width=1)
        d.rounded_rectangle([64, y + 16, 124, y + 62], radius=8, fill=BAND_COLOR[band])
        t = f'{score}'
        d.text((64 + (60 - d.textlength(t, font=font(F_SANS_B, 24))) / 2, y + 24), t,
               font=font(F_SANS_B, 24), fill=WHITE)
        d.text((140, y + 12), f'{key}  ·  {band}', font=font(F_SANS_B, 22), fill=DARK_TEXT)
        d.text((140, y + 42), summary, font=font(F_SANS, 20), fill=DARK_TEXT)
        d.text((W - 560, y + 12), why, font=font(F_SANS, 18), fill=GREY_TEXT)
        y += 90
    d.text((48, H - 40), 'UI mock-up rendered from the same sample data — live Jira install needs an Atlassian account (see TESTING.md).',
           font=font(F_SANS, 17), fill=GREY_TEXT)
    img.save(os.path.join(FRAMES, fname))
    return (fname, dur)


def issue_card(fname, dur):
    img, d = base(LIGHT_BG)
    d.rectangle([0, 0, W, 64], fill=(255, 255, 255))
    d.rectangle([0, 64, W, 66], fill=(223, 225, 230))
    d.text((48, 18), 'Jira issue  ·  DEMO-101', font=font(F_SANS_B, 22), fill=DARK_TEXT)
    d.text((W - 420, 18), 'TriageLens — Issue Risk', font=font(F_SANS_B, 22), fill=(0, 82, 204))
    d.rounded_rectangle([48, 92, W - 48, 512], radius=12, fill=(255, 255, 255),
                        outline=(223, 225, 230), width=1)
    title = 'DEMO-101  —  97/100'
    d.text((72, 112), title, font=font(F_SANS_B, 34), fill=DARK_TEXT)
    pill_x = 72 + int(d.textlength(title, font=font(F_SANS_B, 34))) + 24
    d.rounded_rectangle([pill_x, 112, pill_x + 130, 152], radius=16, fill=RED)
    d.text((pill_x + 22, 120), 'Critical', font=font(F_SANS_B, 22), fill=WHITE)
    pill2_x = pill_x + 142
    d.rounded_rectangle([pill2_x, 112, pill2_x + 124, 152], radius=16, fill=RED)
    d.text((pill2_x + 20, 120), 'Overdue', font=font(F_SANS_B, 22), fill=WHITE)
    d.text((72, 168), 'Payment webhook retries fail silently after deploy',
           font=font(F_SANS, 24), fill=DARK_TEXT)
    d.text((72, 206), 'Status: In Progress  ·  Priority: Highest  ·  Owner: unassigned  ·  Due: 2026-12-01  ·  Last update: 16 days ago',
           font=font(F_SANS, 20), fill=GREY_TEXT)
    d.text((72, 240), 'Blocked by: DEMO-104', font=font(F_SANS, 20), fill=DARK_TEXT)
    d.text((72, 276), 'Why this score:', font=font(F_SANS_B, 22), fill=DARK_TEXT)
    reasons = ['Priority Highest (+30)', 'No update for 16 days (+20)',
               'Overdue by 5 days (due 2026-12-01) (+15)', 'Unassigned (+10)',
               'Blocked by DEMO-104 (+12)', 'Bug (+5)', 'Open for 66 days (+5)']
    y = 308
    for r in reasons:
        d.text((72, y), '•  ' + r, font=font(F_SANS, 20), fill=DARK_TEXT)
        y += 27
    d.rounded_rectangle([48, 528, 560, 578], radius=10, fill=(0, 82, 204))
    d.text((72, 542), 'Suggest owners for this issue', font=font(F_SANS_B, 22), fill=WHITE)
    d.rounded_rectangle([48, 594, W - 48, 682], radius=12, fill=(255, 255, 255),
                        outline=(223, 225, 230), width=1)
    d.text((72, 610), 'Suggested owner: Carol Wang — 1 recent payments issue, 1 open issue now.',
           font=font(F_SANS_B, 21), fill=DARK_TEXT)
    d.text((72, 642), 'Suggestions only — TriageLens never assigns anyone.',
           font=font(F_SANS, 20), fill=GREY_TEXT)
    img.save(os.path.join(FRAMES, fname))
    return (fname, dur)


def main():
    demo_lines = read_lines(os.path.join(ROOT, 'demo', 'terminal-demo.txt'))
    test_lines = read_lines(os.path.join(ROOT, 'demo', 'terminal-tests.txt'))
    test_tail = [ln for ln in test_lines if ln.strip()][-14:]

    scenes = [
        title_card('01-title.png', 'CODEGEIST 2026  ·  ATLASSIAN HACKATHON',
                   'TriageLens — Sprint Risk Triage for Jira',
                   ['Five read-only MCP tools that rank a sprint by delivery risk,',
                    'explain every point of the score, and suggest owners.',
                    'Category: Apps for Software Teams  ·  Bonus: Best app with Atlassian MCP'],
                   10),
        bullets_card('02-problem.png', 'THE PROBLEM',
                     'The riskiest work hides in plain sight',
                     ['A Highest-priority bug nobody owns, untouched for two weeks,',
                      'overdue — and blocked by another ticket.',
                      'Teams triage from gut feel. TriageLens triages from live Jira data.',
                      'Ask an agent: “Summarize the riskiest open issues this sprint.”'],
                     9),
        bullets_card('03-arch.png', 'HOW IT WORKS',
                     'Jira context → MCP tools → any agent',
                     ['Forge app (Node.js 24, UI Kit 2, TypeScript) on the Jira Cloud REST API.',
                      'rovo:mcp exposes 5 tools: get-issue-risk, list-sprint-risks,',
                      'summarize-sprint-risks, suggest-owners, find-stale-blocked.',
                      'rovo:skill bundles the same tools into a reusable triage workflow.',
                      'Same results in Jira: issue panel + Sprint Risk Board project page.'],
                     11),
        terminal_card('04-tests.png', '$ npm test — 20 unit + manifest-contract tests',
                      test_tail, 11),
        terminal_card('05-tool1.png', 'Tool 1 — get-issue-risk  { issueKey: "DEMO-101" }',
                      short_lines(section(demo_lines, 'Tool 1')), 11),
        terminal_card('06-tools23.png', 'Tools 2 + 3 — ranked risks + sprint briefing',
                      short_lines(section(demo_lines, 'Tool 2'))[:8]
                      + short_lines(section(demo_lines, 'Tool 3'))[:8], 13),
        terminal_card('07-tools45.png', 'Tools 4 + 5 — owner suggestions + stale / blocked sweep',
                      short_lines(section(demo_lines, 'Tool 4'))[:8]
                      + short_lines(section(demo_lines, 'Tool 5'))[:8], 12),
        board_card('08-board.png', 18),
        issue_card('09-issue.png', 13),
        bullets_card('10-skill.png', 'ROVO SKILL — ALSO IN THE BOX',
                     'One SKILL.md, the whole triage workflow',
                     ['skills/sprint-triage/SKILL.md: rank → brief → drill in →',
                      'suggest owners → daily stale/blocked sweep.',
                      'References: the risk model and a stand-up report template.',
                      'That is why the app also qualifies for the Best Agents bonus.'],
                     10),
        bullets_card('11-status.png', 'STATUS — WHAT IS REAL, WHAT IS NEXT',
                     'Built and validated locally on 2026-12-06',
                     ['Real: 20/20 tests, clean typecheck, all 5 tools run on sample data.',
                      'Real: deterministic risk model — same data, same score, every reason shown.',
                      'Next (needs a human login): forge login → register → deploy → install,',
                      'then verify live in Jira + Rovo Studio. Full steps: docs/TESTING.md.'],
                     11),
        title_card('12-end.png', 'TRIAGELENS',
                   'Ship with confidence.',
                   ['Source, description and testing instructions ship with this entry.',
                    'Built by 神 for Codegeist 2026.'],
                   7),
    ]

    concat = os.path.join(FRAMES, 'concat.txt')
    with open(concat, 'w', encoding='utf-8') as f:
        for fname, dur in scenes:
            f.write(f"file '{fname}'\n duration {dur}\n")
        f.write(f"file '{scenes[-1][0]}'\n")
    out = os.path.join(ROOT, 'video', 'triagelens-demo.mp4')
    subprocess.run(['ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', concat,
                    '-vf', 'scale=1280:720,fps=30,format=yuv420p',
                    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                    out], check=True, capture_output=True, text=True)
    total = sum(d for _, d in scenes)
    print(f'Wrote {out} ({total}s, {len(scenes)} scenes)')


if __name__ == '__main__':
    main()
