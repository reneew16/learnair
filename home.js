console.log("🧪 home.js is running...");

let activeMetric = null;

// Load CSV data
d3.csv("IEQ_data.csv").then(function(data) {
  console.log("✅ CSV loaded:", data.slice(0, 3));

  // Clean and convert numeric values
  data.forEach(d => {
    d.room = d.room.trim();
    d.period = d.period.trim();
    d.term = d.term.trim();
    d.ieq_score = +d.ieq_score;
    d.productivity_score = +d.productivity_score;
    d.mismatch_score = +d["most_common_mismatch_level"];
    d.co2_pass = +d.co2_pass;
    d.temp_pass = +d.temp_pass;
    d.humidity_pass = +d.humidity_pass;
    d.sound_pass = +d.sound_pass;
    d.light_pass = +d.light_pass;
  });

  const valid = data.filter(d => !["Recess", "Lunch"].includes(d.period));

  // ===== TOP STATS =====
  const totalClassrooms = new Set(valid.map(d => d.room)).size;
  const avgProductivity = d3.mean(valid, d => d.productivity_score).toFixed(1);
  const avgIEQ = d3.mean(valid, d => d.ieq_score).toFixed(1);

  // Update stat card values
  document.getElementById("total-classrooms").textContent = totalClassrooms;
  document.getElementById("avg-productivity").textContent = avgProductivity;
  document.getElementById("avg-ieq").textContent = avgIEQ;

  ["avg-productivity", "avg-ieq"].forEach(id => {
    const el = document.getElementById(id);
    const parent = el.closest(".score-card");
    const value = parseFloat(el.textContent);
  
    if (!parent || isNaN(value)) return;
  
    parent.classList.remove("score-good", "score-mid", "score-bad");
  
    let note = parent.querySelector(".score-note");
    if (!note) {
      note = document.createElement("div");
      note.className = "score-note";
      parent.appendChild(note);
    }
  
    if (value >= 60) {
      parent.classList.add("score-good");
      note.textContent = "✓ Meets optimal benchmark";
    } else if (value >= 40) {
      parent.classList.add("score-mid");
      note.textContent = `↓ ${(60 - value).toFixed(1)} points below optimal`;
    } else {
      parent.classList.add("score-bad");
      note.textContent = `↓ ${(60 - value).toFixed(1)} points below optimal`;
    }
  });
  

  // ===== TABLE =====
  const tableBody = document.getElementById("classroom-table-body");
  tableBody.innerHTML = "";

  const grouped = d3.group(valid, d => d.room);

  grouped.forEach((rows, room) => {
    const avgIEQ = d3.mean(rows, d => d.ieq_score).toFixed(0);
    const avgProd = d3.mean(rows, d => d.productivity_score).toFixed(0);

    const issues = { Temp: 0, CO2: 0, Humidity: 0, Sound: 0, Light: 0 };
    rows.forEach(d => {
      if (d.temp_pass === 0) issues.Temp++;
      if (d.co2_pass === 0) issues.CO2++;
      if (d.humidity_pass === 0) issues.Humidity++;
      if (d.sound_pass === 0) issues.Sound++;
      if (d.light_pass === 0) issues.Light++;
    });

    const topIssues = Object.entries(issues)
      .sort((a, b) => b[1] - a[1])
      .filter(([_, count]) => count > 0)
      .slice(0, 3)
      .map(([issue]) => `⚠️ ${issue}`)
      .join("<br>") || "–";

    const termMismatchSums = {};
    const termCounts = {};

    rows.forEach(d => {
      if (!termMismatchSums[d.term]) {
        termMismatchSums[d.term] = 0;
        termCounts[d.term] = 0;
      }
      termMismatchSums[d.term] += d.mismatch_score;
      termCounts[d.term]++;
    });

    const alertSummary = Object.keys(termMismatchSums).reduce((acc, term) => {
      const avgMismatch = termMismatchSums[term] / termCounts[term];
      if (avgMismatch > 40) acc.push(`🔴 ${term}`);
      return acc;
    }, []).join("<br>") || "🟢 No critical alerts";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${room}</td>
      <td>${avgIEQ}</td>
      <td>${avgProd}</td>
      <td>${topIssues}</td>
      <td>${alertSummary}</td>
      <td><a href="classroom.html?room=${room}"><button class="view-btn">View ${room} Statistics</button></a></td>
    `;
    tableBody.appendChild(row);
  });

  // Toggle metric panel via "View More" buttons
  document.querySelectorAll(".toggle-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const metricKey = btn.dataset.metric;

      if (activeMetric === metricKey) {
        document.getElementById("metric-panel").style.display = "none";
        activeMetric = null;
        btn.textContent = "View More";
      } else {
        activeMetric = metricKey;
        document.getElementById("metric-panel").style.display = "block";

        document.querySelectorAll(".toggle-btn").forEach(b => b.textContent = "View More");
        btn.textContent = "View Less";

        const title = metricKey === "productivity_score" ? "Average Productivity Score" : "Average IEQ Score";
        const desc = metricKey === "productivity_score"
          ? "This score reflects students' ability to maintain focus and engagement during instructional periods. It is inferred from real-time environmental data including light, sound, CO₂ levels, and temperature — conditions known to impact attention span and cognitive endurance."
          : "Indoor Environmental Quality (IEQ) aggregates five critical variables — CO₂ concentration, temperature, relative humidity, light, and ambient noise — into a unified score. Higher IEQ is associated with reduced absenteeism, better concentration, and improved academic outcomes.";

        document.getElementById("metric-title").textContent = title;
        document.getElementById("metric-description").textContent = desc;

        const filtered = data.filter(d => !["Recess", "Lunch"].includes(d.period));
        const grouped = d3.groups(filtered, d => d.room);

        const traces = grouped.map(([room, rows]) => {
          const termMap = d3.rollup(rows, v => d3.mean(v, d => Math.min(100, +d[metricKey])), d => d.term);
          const terms = Array.from(termMap.keys()).sort();

          return {
            x: terms,
            y: terms.map(t => termMap.get(t)),
            mode: 'lines+markers',
            name: room,
            type: 'scatter'
          };
        });

        Plotly.newPlot("plotly-chart", traces, {
          title: `${title} by Term`,
          xaxis: { title: "Term", type: "category" },
          yaxis: { title: "Score (0–100)", range: [0, 100] },
          margin: { t: 40, b: 40 }
        });

        const lowPerformers = traces.filter(trace => Math.min(...trace.y) < 40);
        const alertBox = document.getElementById("metric-alert");

        if (lowPerformers.length > 0) {
          const affectedRooms = lowPerformers.map(t => t.name).join(", ");
          alertBox.innerHTML = `⚠️ Alert: ${affectedRooms} consistently recorded low ${title.toLowerCase()} (<40). Consider reviewing their IEQ conditions and scheduling adjustments.`;
          alertBox.style.display = "block";
        } else {
          alertBox.style.display = "none";
        }
      }
    });
  });
});

