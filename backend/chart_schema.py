"""Bounded chart payloads; no executable code, arbitrary URLs or nonfinite values."""
from typing import Annotated, Literal
from urllib.parse import urlsplit
import re

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator

Number = Annotated[float, Field(strict=True, allow_inf_nan=False, ge=-1e18, le=1e18)]
Label = Annotated[str, Field(strict=True, min_length=1, max_length=180)]


class ChartSeries(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Label
    values: list[Number | None] = Field(min_length=1, max_length=40)


class StatChart(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: Literal[1]
    type: Literal["line", "bar"]
    axis: Literal["period", "region"] = "period"
    title: Label
    unit: Annotated[str, Field(strict=True, max_length=100)]
    labels: list[Label] = Field(min_length=1, max_length=40)
    series: list[ChartSeries] = Field(min_length=1, max_length=6)
    sources: list[str] = Field(min_length=1, max_length=3)
    derived: bool = False

    @field_validator("sources")
    @classmethod
    def official_sources(cls, values):
        for value in values:
            url = urlsplit(value)
            if (url.scheme != "https" or url.netloc != "stat.gov.kg" or url.query or url.fragment
                    or not re.fullmatch(r"/(ru|kg)/opendata/category/\d+/", url.path)):
                raise ValueError("Chart sources must be official dataset pages")
        return values

    @model_validator(mode="after")
    def matching_dimensions(self):
        if len(set(self.labels)) != len(self.labels):
            raise ValueError("Chart labels must be unique")
        if any(len(row.values) != len(self.labels) for row in self.series):
            raise ValueError("Chart dimensions do not match")
        if not any(value is not None for row in self.series for value in row.values):
            raise ValueError("Chart contains no observations")
        return self


def validated_charts(raw):
    if not isinstance(raw, list) or len(raw) > 3:
        return []
    charts = []
    for value in raw:
        try:
            charts.append(StatChart.model_validate(value).model_dump())
        except (ValidationError, TypeError, ValueError):
            continue
    return charts
