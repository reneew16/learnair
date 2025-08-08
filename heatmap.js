

function generateMismatchHeatmap(data, label = "Heatmap", containerId = "heatmap") {
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const periods = ["S1", "S2", "Recess", "S3", "S4", "Lunch", "S5", "S6"];

  const z = [], text = [], labels = [];

  for (const period of periods) {
    const row = [], hoverRow = [], labelRow = [];
    for (const day of days) {
      const cell = data.find(d => d.day_of_week === day && d.period === period);
      if (cell) {
        const score = Number(cell.most_common_mismatch_level);
        if (["Recess", "Lunch"].includes(cell.period)) {
          row.push(null);
          hoverRow.push("");
          labelRow.push("");
        } else {
          row.push(score);
          hoverRow.push(
            `Subject: ${cell.most_common_subject}<br>` +
            `Required: ${cell.required_productivity_score}<br>` +
            `Actual: ${cell.productivity_score}<br>` +
            `Mismatch Intensity: ${score}` +
            (cell.improvement ? `<br><b>✅ ${cell.improvement}% improvement</b>` : "")
          );
          labelRow.push(cell.most_common_subject);
        }
      } else {
        row.push(null);
        hoverRow.push("No data");
        labelRow.push("");
      }
    }
    z.push(row);
    text.push(hoverRow);
    labels.push(labelRow);
  }

  const trace = {
    z,
    x: days,
    y: periods,
    type: "heatmap",
    text,
    hoverinfo: "text",
    zmin: 0,
    zmax: 100,
    showscale: true,
    colorscale: [
      [0, "green"],
      [0.2, "yellowgreen"],
      [0.5, "orange"],
      [0.8, "red"],
      [1, "darkred"]
    ],
    colorbar: {
      title: { text: "Mismatch Severity", side: "left" },
      tickvals: [0, 20, 50, 80, 100],
      ticktext: ["None", "Low", "Moderate", "High", "Critical"]
    }
  };

  const annotations = [];
  for (let i = 0; i < periods.length; i++) {
    for (let j = 0; j < days.length; j++) {
      const subject = labels[i][j];
      if (subject) {
        annotations.push({
          x: days[j],
          y: periods[i],
          text: subject,
          showarrow: false,
          font: { color: "black", size: 12, family: "Poppins, sans-serif" }
        });
      }
    }
  }

  Plotly.newPlot(containerId, [trace], {
    title: label,
    annotations,
    xaxis: { title: "Day of Week", side: "top" },
    yaxis: { title: "Period", autorange: "reversed" },
    margin: { t: 150, l: 80, r: 80, b: 50 },
    paper_bgcolor: "white",
    plot_bgcolor: "white",
    width: 1300,
    height: 600
  });
}

function showHeatmap(type) {
  const current = document.getElementById("heatmap-current");
  const suggested = document.getElementById("heatmap-suggested");
  const buttons = document.querySelectorAll(".toggle-btn");
  const indicator = document.querySelector(".toggle-indicator");

  current.style.display = type === "current" ? "block" : "none";
  suggested.style.display = type === "suggested" ? "block" : "none";

  buttons.forEach(btn => btn.classList.remove("active"));
  const activeBtn = type === "current" ? buttons[0] : buttons[1];
  activeBtn.classList.add("active");

  indicator.style.transform = type === "current" ? "translateX(0%)" : "translateX(100%)";
}

function updateSubheading() {
  const room = document.getElementById("room-select")?.value || "1A";
  const term = document.getElementById("term-select")?.value || "Term 1";
  const termRange = {
    "Term 1": "Feb–Apr",
    "Term 2": "May–Aug",
    "Term 3": "Sep–Oct",
    "Term 4": "Nov–Dec"
  }[term] || "";

  const subheading = document.getElementById("subheading");
  if (subheading) subheading.textContent = `${room} | ${term} | ${termRange}`;
}

function loadHeatmap(term, room, year) {
  Plotly.d3.csv("IEQ_data.csv", function(err, rows) {
    if (err) throw err;

    const filtered = rows.filter(row =>
      row.term?.trim().toLowerCase() === term.toLowerCase() &&
      row.room?.trim().toLowerCase() === room.toLowerCase() &&
      Number(row.year) === Number(year)
    );

    const mapped = filtered.map(row => ({
      day_of_week: row.day_of_week,
      period: row.period,
      most_common_subject: row.most_common_subject,
      most_common_mismatch_level: row.most_common_mismatch_level,
      required_productivity_score: +row.required_productivity_score,
      productivity_score: +row.productivity_score
    }));

    generateMismatchHeatmap(mapped, `${term} – Room ${room} – Current`, "heatmap-current");

    Plotly.d3.csv("IEQ_data_suggested.csv", function(err2, suggestedRows) {
      if (err2) throw err2;

      const suggestedFiltered = suggestedRows.filter(row =>
        row.term?.trim().toLowerCase() === term.toLowerCase() &&
        row.room?.trim().toLowerCase() === room.toLowerCase() &&
        Number(row.year) === Number(year)
      );

      const mappedSuggested = suggestedFiltered.map(row => {
        const matching = mapped.find(c => c.day_of_week === row.day_of_week && c.period === row.period);
        const prev = matching ? Number(matching.most_common_mismatch_level) : null;
        const current = Number(row.most_common_mismatch_level);
        let improvement = null;
        if (prev !== null && prev > current) {
          improvement = Math.round(((prev - current) / prev) * 100);
        }

        return {
          day_of_week: row.day_of_week,
          period: row.period,
          most_common_subject: row.most_common_subject,
          most_common_mismatch_level: row.most_common_mismatch_level,
          required_productivity_score: +row.required_productivity_score,
          productivity_score: +row.productivity_score,
          improvement
        };
      });

      generateMismatchHeatmap(mappedSuggested, `Suggested – Room ${room} – ${term} ${year}`, "heatmap-suggested");
    });
  });
}

function loadProductivityBoxplot(term, room, year) {
  Plotly.d3.csv("IEQ_data_raw.csv", function (err, rows) {
    if (err) {
      console.error("Error loading IEQ_data.csv", err);
      return;
    }

    const filtered = rows.filter(row =>
      row.term?.trim().toLowerCase() === term.toLowerCase() &&
      row.room?.trim().toLowerCase() === room.toLowerCase() &&
      Number(row.year) === Number(year)
    );

    if (filtered.length === 0) {
      console.warn("No data found for boxplot with term, room, and year:", term, room, year);
      Plotly.purge("boxplot-productivity");
      return;
    }

    const weeks = [...new Set(filtered.map(row => row.school_week))].sort((a, b) => +a - +b);
    const traces = [];

    const allScores = filtered.map(d => +d.productivity_score).filter(v => !isNaN(v));
    const avgScore = (allScores.reduce((a, b) => a + b, 0) / allScores.length).toFixed(1);
    document.getElementById("avg-score").textContent = avgScore;

    let underperformingWeeks = 0;

    for (const week of weeks) {
      const weekData = filtered.filter(d => d.school_week === week);
      const scores = weekData.map(d => +d.productivity_score).filter(v => !isNaN(v));
      if (scores.length === 0) continue;

      const median = scores.sort((a, b) => a - b)[Math.floor(scores.length / 2)];
      if (median < 30) underperformingWeeks++;

      let color = "red";
      if (median >= 50) color = "green";
      else if (median >= 30) color = "orange";

      traces.push({
        y: scores,
        x: Array(scores.length).fill(week),
        name: `Week ${week}`,
        type: "box",
        boxpoints: "outliers",
        marker: { color, size: 8  },
        line: { color, width: 2 },
        fillcolor: color,
        opacity: 0.6,
        width: 0.8  // ← add this line
      });
    }

    const alertBox = document.getElementById("productivity-alert");
    if (underperformingWeeks >= 3) {
      alertBox.innerHTML = `⚠️ Alert: Productivity was critically low in <b>${underperformingWeeks} weeks</b> this term. Consider reviewing classroom schedules or conditions.`;
      alertBox.style.display = "block";
    } else {
      alertBox.style.display = "none";
    }

    const layout = {
      title: "Weekly Productivity Score Variation",
      xaxis: { title: "School Week", tickvals: weeks },
      yaxis: { title: "Productivity Score (0–100)", range: [0, 100] },
      shapes: [{
        type: "line",
        x0: 0, x1: 1, xref: "paper",
        y0: 50, y1: 50,
        line: { color: "gray", width: 1, dash: "dot" }
      }],
      margin: { t: 60, l: 60, r: 30, b: 50 },
      paper_bgcolor: "white",
      plot_bgcolor: "white",
      boxmode: "group"
    };

    Plotly.newPlot("boxplot-productivity", traces, layout);
  });
}



// Initial load
document.addEventListener("DOMContentLoaded", () => {
  drawLineChart("co2");
});

document.addEventListener("DOMContentLoaded", () => {
  const toggleBtn = document.getElementById("info-toggle");
  const infoBox = document.getElementById("productivity-info-box");

  if (toggleBtn && infoBox) {
    toggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      infoBox.classList.toggle("open");
    });

    document.addEventListener("click", (e) => {
      if (!infoBox.contains(e.target) && e.target !== toggleBtn) {
        infoBox.classList.remove("open");
      }
    });
  }
});



function getIEQStatus(variable, value) {
  switch (variable) {
    case 'co2': return value <= 1000 ? 'optimal' : value <= 1200 ? 'borderline' : 'poor';
    case 'ta': return value >= 20 && value <= 24 ? 'optimal' : (value === 19 || value === 25) ? 'borderline' : 'poor';
    case 'rh': return value >= 30 && value <= 60 ? 'optimal' : 'poor';
    case 'lux': return value >= 500 && value <= 750 ? 'optimal' : (value >= 300 && value < 500) ? 'borderline' : 'poor';
    case 'spl': return value < 50 ? 'optimal' : value < 55 ? 'borderline' : 'poor';
    default: return 'optimal';
  }
}

function loadIEQSummary(term, room, year) {
  Plotly.d3.csv("IEQ_data.csv", function(err, rows) {
    if (err) {
      console.error("Failed to load IEQ_data.csv", err);
      return;
    }

    const filtered = rows.filter(row =>
      row.term?.trim().toLowerCase() === term.toLowerCase() &&
      row.room?.trim().toLowerCase() === room.toLowerCase() &&
      !["Recess", "Lunch"].includes(row.period) &&
      Number(row.year) === Number(year)
    );

    if (filtered.length === 0) {
      console.warn("No IEQ data found for", term, room, year);
      return;
    }

    const avg = (arr) => arr.reduce((sum, val) => sum + parseFloat(val || 0), 0) / arr.length;

    const avgIEQ = {
      ieq_score: avg(filtered.map(r => +r.ieq_score)),
      co2: avg(filtered.map(r => +r.co2)),
      ta: avg(filtered.map(r => +r.ta)),
      rh: avg(filtered.map(r => +r.rh)),
      lux: avg(filtered.map(r => +r.lux)),
      spl: avg(filtered.map(r => +r.spl)),
      co2_score: avg(filtered.map(r => +r.co2_score)) * 100,
      temp_score: avg(filtered.map(r => +r.temp_score)) * 100,
      humidity_score: avg(filtered.map(r => +r.humidity_score)) * 100,
      sound_score: avg(filtered.map(r => +r.sound_score)) * 100,
      light_score: avg(filtered.map(r => +r.light_score)) * 100,
    };

    // Update score display
    const scoreEl = document.getElementById("avg-ieq-score");
    if (scoreEl) scoreEl.textContent = avgIEQ.ieq_score.toFixed(1);

    // Render variable cards
    const cardsContainer = document.getElementById("ieq-cards");
    if (cardsContainer) {
      cardsContainer.innerHTML = '';
      const variables = [
        { key: "co2", label: "CO₂", value: avgIEQ.co2, unit: "ppm" },
        { key: "ta", label: "Temp", value: avgIEQ.ta, unit: "°C" },
        { key: "rh", label: "Humidity", value: avgIEQ.rh, unit: "%" },
        { key: "lux", label: "Light", value: avgIEQ.lux, unit: "lux" },
        { key: "spl", label: "Sound", value: avgIEQ.spl, unit: "dBA" }
      ];

      for (const v of variables) {
        const status = getIEQStatus(v.key, v.value);
        const div = document.createElement("div");
        div.className = `ieq-card ${status}`;
        const tooltipText = getTooltipText(v.key, v.value);
div.innerHTML = `
  <span>
    <strong>${v.label}</strong><br>${v.value.toFixed(1)} ${v.unit}
  </span>
  <div class="tooltip">${tooltipText}</div>
`;

        cardsContainer.appendChild(div);
      }

      const ieqAlertBox = document.getElementById("ieq-variable-alert");
if (ieqAlertBox) {
  const badVars = [];

  if (getIEQStatus('co2', avgIEQ.co2) === 'poor') badVars.push('CO₂');
  if (getIEQStatus('ta', avgIEQ.ta) === 'poor') badVars.push('Temp');
  if (getIEQStatus('rh', avgIEQ.rh) === 'poor') badVars.push('Humidity');
  if (getIEQStatus('lux', avgIEQ.lux) === 'poor') badVars.push('Light');
  if (getIEQStatus('spl', avgIEQ.spl) === 'poor') badVars.push('Sound');

  if (badVars.length > 0) {
    ieqAlertBox.innerHTML = `⚠️ <strong>Attention:</strong> ${badVars.join(', ')} levels are outside optimal ranges. Consider investigating environmental factors this term.`;
    ieqAlertBox.style.display = "block";
  } else {
    ieqAlertBox.innerHTML = `✅ All IEQ variables are within optimal ranges this term.`;
    ieqAlertBox.style.display = "block";
  }
}

function getTooltipText(key, value) {
  switch (key) {
    case 'co2':
      return value < 1000
        ? "Well-ventilated: CO₂ is under 1000 ppm. Ideal for focus."
        : "High CO₂ can make students feel drowsy or unfocused.";
    case 'ta':
      return value >= 21 && value <= 23
        ? "Comfortable room temp. Good for focus."
        : " Temperature may be too warm or cold, making it harder to concentrate.";
    case 'rh':
      return value >= 40 && value <= 60
        ? "Healthy humidity range. Helps with comfort and air quality."
        : "Too dry or humid. Humidity levels may cause dry throat, sweating, or restlessness during class";
    case 'lux':
      return value >= 300
        ? "Adequate lighting for learning tasks."
        : "Too dim. Lighting may be too low, making it hard to read or stay alert.";
        return value <= 750
        ? "Adequate lighting for learning tasks."
        : "Too bright. Lighting may be too high, making it straining on the eyes.";
        
    case 'spl':
      return value <= 50
        ? "Quiet environment. Great for concentration."
        : "It's noisy, background sounds might distract students or make it harder to hear.";
    default:
      return "No info available.";
  }
}
    }

    // Render radar chart
    const radarTrace = {
      type: 'scatterpolar',
      r: [
        avgIEQ.co2_score,
        avgIEQ.temp_score,
        avgIEQ.humidity_score,
        avgIEQ.sound_score,
        avgIEQ.light_score
      ],
      theta: ['CO₂', 'Temp', 'Humidity', 'Sound', 'Light'],
      fill: 'toself',
      hoverinfo: 'text',
      hovertext: [
        `CO₂ Score: ${avgIEQ.co2_score.toFixed(0)}% (${avgIEQ.co2.toFixed(0)} ppm)`,
        `Temp Score: ${avgIEQ.temp_score.toFixed(0)}% (${avgIEQ.ta.toFixed(1)} °C)`,
        `Humidity Score: ${avgIEQ.humidity_score.toFixed(0)}% (${avgIEQ.rh.toFixed(1)} %)`,
        `Sound Score: ${avgIEQ.sound_score.toFixed(0)}% (${avgIEQ.spl.toFixed(1)} dBA)`,
        `Light Score: ${avgIEQ.light_score.toFixed(0)}% (${avgIEQ.lux.toFixed(1)} lux)`
      ]
    };

    Plotly.newPlot('radar-ieq', [radarTrace], {
      polar: { radialaxis: { visible: true, range: [0, 100] } },
      showlegend: false,
      margin: { t: 40, b: 20 }
    });
  });
  
}


function drawLineChart(data, variable, unit, optimalRange) {
  const weeks = Array.from({ length: 11 }, (_, i) => `${i + 1}`);
  const [optMin, optMax] = optimalRange;

  const grouped = {};
  data.forEach(d => {
    const week = d.school_week;
    if (!grouped[week]) grouped[week] = [];
    grouped[week].push(+d[variable]);
  });

  const x = [], y = [], markerColors = [], markerSymbols = [], outOfRangeWeeks = [];

  weeks.forEach(week => {
    x.push(week);
    if (grouped[week]) {
      const avg = grouped[week].reduce((a, b) => a + b, 0) / grouped[week].length;
      y.push(+avg.toFixed(2));
      if (avg < optMin || avg > optMax) {
        markerColors.push('red');
        markerSymbols.push('triangle-up');
        outOfRangeWeeks.push(week);
      } else {
        markerColors.push('#1f77b4');
        markerSymbols.push('circle');
      }
    } else {
      y.push(null);
      markerColors.push('gray');
      markerSymbols.push('circle');
    }
  });

  const trace = {
    x,
    y,
    mode: 'lines+markers',
    type: 'scatter',
    marker: {
      color: markerColors,
      symbol: markerSymbols,
      size: 10
    },
    line: {
      color: '#1f77b4',
      shape: 'linear'
    },
    name: `${variable} (${unit})`
  };

  const layout = {
    title: 'IEQ Variables',
    xaxis: {
      title: 'School Week',
      tickvals: weeks.map(Number),
      ticktext: weeks
    },
    yaxis: {
      title: `${variable.charAt(0).toUpperCase() + variable.slice(1)} (${unit})`,
      range: getYRange(variable)
    },
    shapes: [
      // Optimal zone
{
  type: 'rect',
  xref: 'paper',
  yref: 'y',
  x0: 0,
  x1: 1,
  y0: optMin,
  y1: optMax,
  fillcolor: '#c8f2d0', // stronger green
  opacity: 0.6,
  line: { width: 0 }
},

// Too low zone
{
  type: 'rect',
  xref: 'paper',
  yref: 'y',
  x0: 0,
  x1: 1,
  y0: getYRange(variable)[0],
  y1: optMin,
  fillcolor: '#ffcccc', // stronger red
  opacity: 0.5,
  line: { width: 0 }
},

// Too high zone
{
  type: 'rect',
  xref: 'paper',
  yref: 'y',
  x0: 0,
  x1: 1,
  y0: optMax,
  y1: getYRange(variable)[1],
  fillcolor: '#ffcccc',
  opacity: 0.5,
  line: { width: 0 }
}

    ],
    margin: { t: 60, r: 60, l: 60, b: 50 },
    legend: {
      x: 1.05,
      y: 1,
      traceorder: 'normal',
      bgcolor: 'white',
      bordercolor: '#ccc',
      borderwidth: 1
    }
  };

  Plotly.newPlot('ieq-line-chart', [trace], layout);

  // Alert logic
const alertBox = document.getElementById("ieq-alert-box");

const suggestionsMap = {
  co2: {
    shortTerm: "Open windows or doors to let in fresh air. Stuffy air can make it harder to stay awake and think clearly.",
    longTerm: "Install ventilation systems or air purifiers to maintain healthy CO₂ levels throughout the day."
  },
  ta: {
    shortTerm: "If the room feels too hot or cold, let your teacher know. Getting the temperature right helps everyone stay focused.",
    longTerm: "Upgrade HVAC systems or add climate zoning to better regulate classroom temperature."
  },
  rh: {
    shortTerm: "If it feels dry or muggy, drink water and ask about using fans or humidifiers. Balanced air helps with comfort and focus.",
    longTerm: "Install smart humidifiers or dehumidifiers to automatically adjust classroom humidity."
  },
  lux: {
    shortTerm: "If it's too dark, move closer to windows or ask to switch on more lights to avoid eye strain.",
    longTerm: "Upgrade to adjustable LED lighting systems to ensure consistent and sufficient brightness for learning."
  },
  spl: {
    shortTerm: "Close windows or doors during class to reduce distractions from outside noise.",
    longTerm: "Use acoustic panels, soft furnishings, or double-glazed windows to improve classroom sound insulation."
  }
};

if (outOfRangeWeeks.length > 0) {
  const tips = suggestionsMap[variable] || {};

  alertBox.style.backgroundColor = "#fdecea";
  alertBox.style.border = "1px solid #f44336";
  alertBox.style.color = "#b71c1c";

  alertBox.innerHTML = `
    ⚠️ <strong>Alert:</strong> ${variable.toUpperCase()} out of range in <strong>Week${outOfRangeWeeks.length > 1 ? "s" : ""} ${outOfRangeWeeks.join(", ")}</strong>.<br><br>
    <strong>Try This:</strong> ${tips.shortTerm || "Ask your teacher to check classroom conditions."}<br><br>
    <strong>Plan Ahead:</strong> ${tips.longTerm || "Consider long-term improvements to help manage this issue."}
  `;
} else {
  alertBox.style.backgroundColor = "#e7f6e7";
  alertBox.style.border = "1px solid #4caf50";
  alertBox.style.color = "#1b5e20";
  alertBox.innerHTML = `✅ All values within optimal range this term.`;
}
}


function getYRange(variable) {
  switch (variable) {
    case 'co2': return [0, 2000];
    case 'ta': return [18, 28];
    case 'rh': return [20, 80];
    case 'lux': return [0, 1200];
    case 'spl': return [30, 70];
    default: return [0, 100];
  }
}

function renderChart(variable) {
  const unitMap = {
    co2: ['ppm', [0, 1000]],
    ta: ['°C', [20, 24]],
    rh: ['%', [30, 60]],
    lux: ['lux', [500, 750]],
    spl: ['dBA', [0, 50]]
  };

  const [unit, optimal] = unitMap[variable] || ['units', [0, 100]];
  const term = document.getElementById('term-select').value;
  const room = document.getElementById('room-select').value;

  Plotly.d3.csv("IEQ_data_raw.csv", function(err, rows) {
    if (err) return console.error("CSV Load Error:", err);

    const filtered = rows.filter(row =>
      row.term === term && row.room === room && !["Recess", "Lunch"].includes(row.period)
    );

    drawLineChart(filtered, variable, unit, optimal);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const toggleBtn = document.getElementById("info-toggle");
  const infoBox = document.getElementById("productivity-info-box");

  toggleBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    infoBox.classList.toggle("open");
  });

  document.addEventListener("click", (e) => {
    if (!infoBox.contains(e.target) && e.target !== toggleBtn) {
      infoBox.classList.remove("open");
    }
  });
});

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".toggle-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const type = btn.textContent.includes("Current") ? "current" : "suggested";
      showHeatmap(type);
    });
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("heatmap-info-toggle");
  const infoBox = document.getElementById("heatmap-info-box");

  if (toggle && infoBox) {
    toggle.addEventListener("click", (e) => {
      e.stopPropagation();
      infoBox.classList.toggle("open");
    });

    document.addEventListener("click", (e) => {
      if (!infoBox.contains(e.target) && e.target !== toggle) {
        infoBox.classList.remove("open");
      }
    });
  }
});


  // Initial render
  renderChart("co2");

  // Update on dropdown change
  ["room-select", "term-select"].forEach(id => {
    const select = document.getElementById(id);
    select.addEventListener("change", () => {
      const activeBtn = document.querySelector(".ieq-btn.active");
      if (activeBtn) renderChart(activeBtn.dataset.var);
    });
  });





// ✅ Proper window.onload to initialize dashboard
window.onload = function () {
  const termSelect = document.getElementById("term-select");
  const roomSelect = document.getElementById("room-select");
  const yearSelect = document.getElementById("year-select");

  const terms = ["Term 1", "Term 2", "Term 3", "Term 4"];
  const rooms = ["1A", "2A"];
  const years = [2019];

  for (let t of terms) termSelect.add(new Option(t, t));
  for (let r of rooms) roomSelect.add(new Option(r, r));
  for (let y of years) yearSelect.add(new Option(y, y));

  const urlParams = new URLSearchParams(window.location.search);
  const selectedRoom = urlParams.get("room") || "1A";

  termSelect.value = "Term 1";
  roomSelect.value = selectedRoom;
  yearSelect.value = 2019;

  function reload() {
    const term = termSelect.value;
    const room = roomSelect.value;
    const year = yearSelect.value;

    updateSubheading();
    loadHeatmap(term, room, year);
    loadProductivityBoxplot(term, room, year);
    loadIEQSummary(term, room, year);
    showHeatmap("current");
  }

  termSelect.onchange = reload;
  roomSelect.onchange = reload;
  yearSelect.onchange = reload;

  reload(); // Initial render

  // ✅ Trigger default tab after full reload
  document.querySelector('.ieq-btn[data-var="co2"]')?.click();
};
