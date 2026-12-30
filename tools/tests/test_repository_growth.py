#!/usr/bin/env python3
"""Offline tests for repository size alerts and the GitHub Actions report."""
import importlib.util
import io
from pathlib import Path
import unittest
from unittest.mock import mock_open, patch


SCRIPT = Path(__file__).resolve().parents[1] / 'repository_growth.py'
spec = importlib.util.spec_from_file_location('repository_growth', SCRIPT)
monitor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)


class RepositoryGrowthTests(unittest.TestCase):
    def test_growth_and_failure_boundaries(self):
        for size, expected in [(0, 'notice'), (4_255_830, 'notice'), (4_355_829, 'notice'),
                               (4_355_830, 'warning'), (4_999_999, 'warning'), (5_000_000, 'error')]:
            with self.subTest(size=size):
                self.assertEqual(monitor.assess(size)[0], expected)

    def test_absolute_warning_survives_a_future_baseline_change(self):
        with patch.object(monitor, 'BASELINE_KB', 4_490_000):
            self.assertEqual(monitor.assess(4_499_999)[0], 'notice')
            self.assertEqual(monitor.assess(4_500_000)[0], 'warning')

    def report(self, value):
        output = io.StringIO()
        with patch('sys.stdin', io.StringIO(value)), patch('sys.stdout', output), \
                patch.dict('os.environ', GITHUB_STEP_SUMMARY='summary'), \
                patch('builtins.open', mock_open()) as target:
            code = monitor.main()
            target.assert_called_once_with('summary', 'a', encoding='utf-8')
            summary = ''.join(call.args[0] for call in target().write.call_args_list)
        return code, output.getvalue(), summary

    def test_warning_is_informational_and_summary_has_signed_growth(self):
        code, annotation, summary = self.report('4355830\n')
        self.assertEqual(code, 0)
        self.assertIn('::warning', annotation)
        for expected in ['4,355,830', '4,255,830', 'da8bce48', '+100,000']:
            self.assertIn(expected, summary)
        self.assertIn('-1,000', self.report('4254830')[2])

    def test_project_limit_fails_with_action(self):
        code, annotation, summary = self.report('5000000')
        self.assertEqual(code, 1)
        self.assertIn('::error', annotation)
        self.assertIn('Pause large additions', summary)

    def test_invalid_or_unavailable_data_fails_without_echoing_input(self):
        for value in ['', 'null', '-1', 'true', '3.5', '"private text"', '{"private text": 1}']:
            with self.subTest(value=value):
                code, annotation, summary = self.report(value)
                self.assertEqual(code, 1)
                self.assertIn('::error', annotation)
                self.assertNotIn('private text', annotation + summary)


if __name__ == '__main__':
    unittest.main()
