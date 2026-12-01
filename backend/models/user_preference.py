from datetime import datetime, timezone
import re
from backend.database import db

class UserPreference(db.Model):
    """User preferences model for appearance, theme, Monaco editor, and analysis settings."""
    __tablename__ = "user_preferences"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True
    )
    theme = db.Column(db.String(20), nullable=False, default="dark")
    editor_font_size = db.Column(db.Integer, nullable=False, default=13)
    editor_tab_size = db.Column(db.Integer, nullable=False, default=4)
    editor_word_wrap = db.Column(db.String(10), nullable=False, default="on")
    editor_line_numbers = db.Column(db.String(10), nullable=False, default="on")
    editor_minimap = db.Column(db.Boolean, nullable=False, default=False)
    editor_auto_layout = db.Column(db.Boolean, nullable=False, default=True)
    auto_save_history = db.Column(db.Boolean, nullable=False, default=True)
    show_code_quality_suggestions = db.Column(db.Boolean, nullable=False, default=True)
    show_warning_details = db.Column(db.Boolean, nullable=False, default=True)
    display_complexity_metrics = db.Column(db.Boolean, nullable=False, default=True)
    default_python_filename = db.Column(db.String(255), nullable=False, default="main.py")
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    VALID_THEMES = {"dark", "light", "system"}
    VALID_TAB_SIZES = {2, 4}
    MIN_FONT_SIZE = 12
    MAX_FONT_SIZE = 20
    DEFAULT_ANALYSIS_PREFERENCES = {
        "auto_save_history": True,
        "show_code_quality_suggestions": True,
        "show_warning_details": True,
        "display_complexity_metrics": True,
        "default_python_filename": "main.py",
    }
    VALID_PYTHON_FILENAME_REGEX = re.compile(r"^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.py$")

    @classmethod
    def _parse_bool(cls, val, field_label: str) -> tuple[bool, str, bool]:
        """Strictly parse a boolean preference value."""
        if isinstance(val, bool):
            return True, "", val
        if isinstance(val, str):
            normalized = val.strip().lower()
            if normalized in {"true", "on", "yes", "1"}:
                return True, "", True
            if normalized in {"false", "off", "no", "0"}:
                return True, "", False
        return False, f"{field_label} must be a boolean value.", False

    @classmethod
    def validate_python_filename(cls, filename) -> tuple[bool, str, str]:
        """Validate a Python default filename (.py extension, non-empty, safe characters)."""
        if not isinstance(filename, str):
            return False, "Default Python filename must be a string.", ""

        clean = filename.strip()
        if not clean:
            return False, "Default Python filename cannot be empty.", ""

        if "/" in clean or "\\" in clean or ".." in clean:
            return False, "Default Python filename cannot contain path separators or '..'.", ""

        if len(clean) > 255:
            return False, "Default Python filename cannot exceed 255 characters.", ""

        if not clean.lower().endswith(".py"):
            return False, "Default Python filename must end with .py.", ""

        if clean.lower() == ".py" or not cls.VALID_PYTHON_FILENAME_REGEX.match(clean):
            return (
                False,
                "Default Python filename must contain valid filename characters and end with .py (e.g. main.py).",
                "",
            )

        return True, "", clean

    @classmethod
    def validate_preferences(cls, data: dict) -> tuple[bool, str, dict]:
        """Validate preference input dictionary and return cleaned values."""
        if not isinstance(data, dict):
            return False, "Preferences payload must be a JSON object.", {}

        cleaned = {}

        # Theme validation
        if "theme" in data:
            theme = str(data["theme"]).strip().lower()
            if theme not in cls.VALID_THEMES:
                return False, f"Invalid theme. Must be one of: {', '.join(cls.VALID_THEMES)}.", {}
            cleaned["theme"] = theme

        # Editor preferences validation
        editor_data = data.get("editor", {}) if isinstance(data.get("editor"), dict) else data

        if "fontSize" in editor_data or "font_size" in editor_data:
            val = editor_data.get("fontSize", editor_data.get("font_size"))
            try:
                font_size = int(val)
                if font_size < cls.MIN_FONT_SIZE or font_size > cls.MAX_FONT_SIZE:
                    return False, f"Font size must be between {cls.MIN_FONT_SIZE} and {cls.MAX_FONT_SIZE} px.", {}
                cleaned["editor_font_size"] = font_size
            except (ValueError, TypeError):
                return False, "Font size must be an integer.", {}

        if "tabSize" in editor_data or "tab_size" in editor_data:
            val = editor_data.get("tabSize", editor_data.get("tab_size"))
            try:
                tab_size = int(val)
                if tab_size not in cls.VALID_TAB_SIZES:
                    return False, f"Tab size must be either 2 or 4 spaces.", {}
                cleaned["editor_tab_size"] = tab_size
            except (ValueError, TypeError):
                return False, "Tab size must be an integer (2 or 4).", {}

        if "wordWrap" in editor_data or "word_wrap" in editor_data:
            val = editor_data.get("wordWrap", editor_data.get("word_wrap"))
            if isinstance(val, bool):
                cleaned["editor_word_wrap"] = "on" if val else "off"
            elif isinstance(val, str):
                val_clean = val.strip().lower()
                if val_clean not in {"on", "off"}:
                    return False, "Word wrap must be 'on' or 'off'.", {}
                cleaned["editor_word_wrap"] = val_clean

        if "lineNumbers" in editor_data or "line_numbers" in editor_data:
            val = editor_data.get("lineNumbers", editor_data.get("line_numbers"))
            if isinstance(val, bool):
                cleaned["editor_line_numbers"] = "on" if val else "off"
            elif isinstance(val, str):
                val_clean = val.strip().lower()
                if val_clean not in {"on", "off"}:
                    return False, "Line numbers must be 'on' or 'off'.", {}
                cleaned["editor_line_numbers"] = val_clean

        if "minimap" in editor_data:
            val = editor_data["minimap"]
            if isinstance(val, dict):
                cleaned["editor_minimap"] = bool(val.get("enabled", False))
            elif isinstance(val, bool):
                cleaned["editor_minimap"] = val
            elif isinstance(val, str):
                cleaned["editor_minimap"] = val.strip().lower() in {"true", "on", "yes", "1"}

        if "automaticLayout" in editor_data or "auto_layout" in editor_data:
            val = editor_data.get("automaticLayout", editor_data.get("auto_layout"))
            if isinstance(val, bool):
                cleaned["editor_auto_layout"] = val
            elif isinstance(val, str):
                cleaned["editor_auto_layout"] = val.strip().lower() in {"true", "on", "yes", "1"}

        # Analysis preferences validation & optional reset
        if data.get("resetAnalysis") is True or data.get("reset_analysis") is True:
            cleaned.update(cls.DEFAULT_ANALYSIS_PREFERENCES)

        if "analysis" in data and not isinstance(data.get("analysis"), dict):
            return False, "Analysis preferences must be a JSON object.", {}

        analysis_data = data.get("analysis") if isinstance(data.get("analysis"), dict) else data

        bool_fields = [
            (("autoSaveHistory", "auto_save_history"), "auto_save_history", "Auto-save analysis history"),
            (
                ("showCodeQualitySuggestions", "show_code_quality_suggestions"),
                "show_code_quality_suggestions",
                "Show code quality suggestions",
            ),
            (("showWarningDetails", "show_warning_details"), "show_warning_details", "Show warning details"),
            (
                ("displayComplexityMetrics", "display_complexity_metrics"),
                "display_complexity_metrics",
                "Display complexity metrics",
            ),
        ]

        for aliases, column_name, label in bool_fields:
            for alias in aliases:
                if alias in analysis_data:
                    ok, err_msg, parsed_val = cls._parse_bool(analysis_data[alias], label)
                    if not ok:
                        return False, err_msg, {}
                    cleaned[column_name] = parsed_val
                    break

        filename_aliases = ("defaultPythonFilename", "default_python_filename", "defaultFilename", "default_filename")
        for alias in filename_aliases:
            if alias in analysis_data:
                ok, err_msg, clean_filename = cls.validate_python_filename(analysis_data[alias])
                if not ok:
                    return False, err_msg, {}
                cleaned["default_python_filename"] = clean_filename
                break

        return True, "", cleaned

    def reset_analysis_defaults(self) -> None:
        """Reset only analysis-related preference columns to their defaults."""
        for key, value in self.DEFAULT_ANALYSIS_PREFERENCES.items():
            setattr(self, key, value)

    def to_dict(self) -> dict:
        """Serialize user preference object for API responses."""
        return {
            "theme": self.theme,
            "editor": {
                "fontSize": self.editor_font_size,
                "tabSize": self.editor_tab_size,
                "wordWrap": self.editor_word_wrap,
                "lineNumbers": self.editor_line_numbers,
                "minimap": self.editor_minimap,
                "automaticLayout": self.editor_auto_layout,
            },
            "analysis": {
                "autoSaveHistory": self.auto_save_history,
                "showCodeQualitySuggestions": self.show_code_quality_suggestions,
                "showWarningDetails": self.show_warning_details,
                "displayComplexityMetrics": self.display_complexity_metrics,
                "defaultPythonFilename": self.default_python_filename,
            },
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<UserPreference user_id={self.user_id} theme={self.theme}>"

