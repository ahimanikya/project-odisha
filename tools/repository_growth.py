#!/usr/bin/env python3
"""Report GitHub's repository size in KB against Project Odisha's growth thresholds."""
import json
import os
import sys


BASELINE_COMMIT = 'da8bce48'
BASELINE_KB = 4_255_830
GROWTH_WARNING_KB = 100_000
SIZE_WARNING_KB = 4_500_000
FAILURE_KB = 5_000_000


def assess(size):
    if type(size) is not int or size < 0:
        raise ValueError('Expected a nonnegative repository size in KB')
    growth = size - BASELINE_KB
    if size >= FAILURE_KB:
        return 'error', 'Pause large additions. Review recent Git objects and move future publication media to R2 before resuming.'
    if size >= SIZE_WARNING_KB or growth >= GROWTH_WARNING_KB:
        return 'warning', 'Review recent large additions and keep generated builds and publication media out of new Git commits.'
    return 'notice', 'Repository size is below the project warning thresholds.'


def main():
    try:
        size = json.load(sys.stdin)
        level, action = assess(size)
    except ValueError:
        level = 'error'
        action = 'GitHub returned no valid size. Check repository read access and rerun the monitor.'
        message = action
        summary = '## Repository size unavailable\n\n' + action
    else:
        growth = size - BASELINE_KB
        message = f'{size:,} KB reported by GitHub ({growth:+,} KB since {BASELINE_COMMIT}). {action}'
        summary = f"""## Repository growth

| Measurement | KB |
| --- | ---: |
| GitHub repository size | {size:,} |
| Baseline at `{BASELINE_COMMIT}` | {BASELINE_KB:,} |
| Change from baseline | {growth:+,} |

Project alerts start at {SIZE_WARNING_KB:,} KB or growth of {GROWTH_WARNING_KB:,} KB.
This monitor fails at {FAILURE_KB:,} KB.

{action}"""
    print(f'::{level} title=Repository growth::{message}')
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as report:
            print(summary, file=report)
    return int(level == 'error')


if __name__ == '__main__':
    sys.exit(main())
