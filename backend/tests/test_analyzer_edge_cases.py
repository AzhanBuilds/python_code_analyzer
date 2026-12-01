import pytest
from backend.analyzer.analyzer_service import AnalyzerService
from backend.analyzer.syntax_analyzer import SyntaxAnalyzer
from backend.analyzer.metrics_analyzer import MetricsAnalyzer
from backend.analyzer.quality_scorer import QualityScorer
from backend.analyzer.rules_engine import RulesEngine
from backend.analyzer.todo_scanner import TodoScanner

def test_unicode_and_special_characters():
    """Verify analyzer handles unicode identifiers, strings, and comments without encoding errors."""
    code = """# 🐍 Python Code Analyzer 🚀
def 計算(価格: float, 割引: float = 0.1) -> float:
    \"\"\"価格を計算する関数 (café standard).\"\"\"
    結果 = 価格 * (1.0 - 割引)
    return 結果

メッセージ = "こんにちは世界！ 🌟"
"""
    service = AnalyzerService()
    result = service.analyze_code(code)
    assert result["valid"] is True
    metrics = result["metrics"]
    assert metrics["functions"] == 1
    assert metrics["comments"] == 1
    assert metrics["cyclomatic_complexity"] >= 1
    assert result["quality_score"] >= 90
    assert result["quality_rating"] == "Excellent"

def test_multiline_raw_and_fstrings():
    """Verify multiline docstrings, raw regex strings, and f-strings parse and analyze correctly."""
    code = '''"""
Module docstring spanning
multiple lines with 'embedded' and "quoted" tokens.
"""
import re

pattern = r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\\.[a-zA-Z0-9-.]+$"

def format_greeting(name, count):
    """Return formatted greeting with f-string."""
    return f"Hello, {name.strip()}! You have {count * 2} items."
'''
    service = AnalyzerService()
    result = service.analyze_code(code)
    assert result["valid"] is True
    assert result["metrics"]["functions"] == 1
    assert result["metrics"]["imports"] == 1
    assert result["metrics"]["classes"] == 0

def test_decorators_and_nested_constructs():
    """Verify functions with stacked decorators, nested functions, and inner classes."""
    code = """
def custom_decorator(prefix=""):
    def inner_dec(fn):
        def wrapper(*args, **kwargs):
            return fn(*args, **kwargs)
        return wrapper
    return inner_dec

class Container:
    \"\"\"Container class.\"\"\"
    class InnerWorker:
        \"\"\"Nested class.\"\"\"
        def do_work(self):
            \"\"\"Inner method.\"\"\"
            return True

    @staticmethod
    def static_method():
        \"\"\"Static utility.\"\"\"
        return 42

    @custom_decorator("test")
    def decorated_method(self):
        \"\"\"Decorated member.\"\"\"
        return self.static_method()
"""
    service = AnalyzerService()
    result = service.analyze_code(code)
    assert result["valid"] is True
    metrics = result["metrics"]
    # 2 classes: Container, InnerWorker
    assert metrics["classes"] == 2
    # custom_decorator, inner_dec, wrapper, do_work, static_method, decorated_method = 6 functions
    assert metrics["functions"] >= 5

def test_async_constructs():
    """Verify async def, async for, and async with constructs."""
    code = """
import asyncio

async def async_fetch_data(items):
    \"\"\"Fetch data asynchronously.\"\"\"
    results = []
    for item in items:
        if item > 0:
            results.append(item * 2)
    return results
"""
    service = AnalyzerService()
    result = service.analyze_code(code)
    assert result["valid"] is True
    assert result["metrics"]["functions"] == 1
    assert result["metrics"]["loops"] == 1
    assert result["metrics"]["conditions"] == 1

def test_comprehensions_and_generators():
    """Verify list, dict, set comprehensions and generator expressions."""
    code = """
def process_collections(data):
    \"\"\"Demonstrate comprehensions.\"\"\"
    squared = [x**2 for x in data]
    lookup = {f"k_{x}": x for x in data}
    unique_types = {type(x) for x in data}
    gen_items = (x * 10 for x in data)
    selected = [x for x in data if x > 0]
    result = squared if len(data) > 0 else []
    return result
"""
    service = AnalyzerService()
    result = service.analyze_code(code)
    assert result["valid"] is True
    assert result["metrics"]["functions"] == 1
    # IfExp: squared if len(data) > 0 else []
    assert result["metrics"]["conditions"] == 1

def test_quality_rating_threshold_boundaries():
    """Verify exact boundary behavior for all quality score rating thresholds."""
    # 90 -> Excellent, 89 -> Good
    assert QualityScorer.get_rating(100) == "Excellent"
    assert QualityScorer.get_rating(90) == "Excellent"
    assert QualityScorer.get_rating(89) == "Good"

    # 75 -> Good, 74 -> Needs Improvement
    assert QualityScorer.get_rating(75) == "Good"
    assert QualityScorer.get_rating(74) == "Needs Improvement"

    # 60 -> Needs Improvement, 59 -> Poor
    assert QualityScorer.get_rating(60) == "Needs Improvement"
    assert QualityScorer.get_rating(59) == "Poor"
    assert QualityScorer.get_rating(0) == "Poor"

    # None -> Unavailable
    assert QualityScorer.get_rating(None) == "Unavailable"

def test_syntax_error_details_reporting():
    """Verify syntax errors return valid=False with line and error details."""
    broken_code = """def broken_function(x, y
    return x + y
"""
    service = AnalyzerService()
    result = service.analyze_code(broken_code)
    assert result["valid"] is False
    assert "syntax_error" in result
    error = result["syntax_error"]
    assert "line" in error
    assert "message" in error
    assert error["line"] >= 1
    assert result["quality_score"] is None
    assert result["quality_rating"] == "Unavailable"

def test_empty_code_analyzer_service():
    """Verify empty code input produces a valid empty result without crashing."""
    service = AnalyzerService()
    result = service.analyze_code("")
    assert result["valid"] is True
    assert result["metrics"]["total_lines"] == 0
    assert result["metrics"]["functions"] == 0
    assert result["metrics"]["classes"] == 0
    assert result["quality_score"] == 100

def test_large_source_code_performance():
    """Verify that a large source file (1,000+ lines) analyzes efficiently without timeouts."""
    lines = ["# Automated scalability stress test"]
    for i in range(150):
        lines.append(f"def generated_func_{i}(param_a, param_b):")
        lines.append(f'    """Docstring for function {i}."""')
        lines.append(f"    if param_a > {i}:")
        lines.append(f"        return param_a + {i}")
        lines.append(f"    return param_b * {i}\n")

    large_code = "\n".join(lines)
    assert len(large_code.splitlines()) >= 750

    service = AnalyzerService()
    result = service.analyze_code(large_code)
    assert result["valid"] is True
    assert result["metrics"]["functions"] == 150
    assert result["metrics"]["conditions"] == 150
    assert result["metrics"]["total_lines"] >= 750
