const meatTypes = ['Poultry', 'Beef', 'Sheep and goat', 'Pork', 'Fish and seafood', 'Other meats'];
const margin = {top: 30, right: 30, bottom: 60, left: 70}; 
const width = 800 - margin.left - margin.right; 
const height = 450 - margin.top - margin.bottom; 

const color = d3.scaleOrdinal()
    .domain(meatTypes)
    .range(d3.schemeSet2);

const totalMeatColor = "#4e79a7"; 
const tooltip = d3.select("#tooltip");

let globalData = [];
let currentYear = 2020;
let currentContinent = "Asia";

d3.csv("merged_dataset.csv").then(data => {
    data.forEach(d => {
        d.Year = +d.Year;
        d.GDP_PPP_Per_Capita = +d.GDP_PPP_Per_Capita;
        d.Total = 0;
        meatTypes.forEach(m => {
            d[m] = +d[m] || 0;
            d.Total += d[m];
        });
    });

    globalData = data;

    const continents = Array.from(new Set(data.map(d => d.Continent).filter(c => c))).sort();
    const select = d3.select("#continentSelect");
    continents.forEach(c => {
        select.append("option").attr("value", c).text(c);
    });

    select.property("value", currentContinent);
    drawLegend();
    update();

    d3.select("#yearSlider").on("input", function() {
        currentYear = +this.value;
        d3.select("#yearVal").text(currentYear);
        update();
    });

    d3.select("#continentSelect").on("change", function() {
        currentContinent = this.value;
        update();
    });
});

function drawLegend() {
    const legendDiv = d3.select("#global-legend");
    legendDiv.html(""); 
    meatTypes.forEach(m => {
        const item = legendDiv.append("div").attr("class", "legend-item");
        item.append("div").attr("class", "legend-color").style("background", color(m));
        item.append("span").text(m);
    });
}

function update() {
    const filteredByContinent = currentContinent === "All" 
        ? globalData 
        : globalData.filter(d => d.Continent === currentContinent);
    
    const yearData = filteredByContinent.filter(d => d.Year === currentYear);

    const displayContinent = currentContinent === "All" ? "Global" : currentContinent;
    d3.select("#line-chart-title").text(`${displayContinent} Average Meat Consumption Trends (1990-2020)`);
    d3.select("#scatter-plot-title").text(`Wealth vs. Meat Consumption (${currentYear}): ${displayContinent}`);

    renderLineChart(filteredByContinent); 
    renderScatter(yearData);             
    renderStackedBar(yearData);
    renderTop10(yearData);
}

function createSVG(selector) {
    d3.select(selector).html("");
    return d3.select(selector)
        .append("svg")
        .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
        .append("g").attr("transform", `translate(${margin.left},${margin.top})`);
}

// --- LINE CHART ---
function renderLineChart(allData) {
    const svg = createSVG("#line-chart");
    const yearlyAvg = d3.groups(allData, d => d.Year).map(([yr, g]) => {
        let res = { Year: yr };
        meatTypes.forEach(m => res[m] = d3.mean(g, d => d[m]));
        return res;
    }).sort((a,b) => a.Year - b.Year);

    const x = d3.scaleLinear().domain([1990, 2020]).range([0, width]);
    const y = d3.scaleLinear().domain([0, d3.max(yearlyAvg, d => d3.max(meatTypes, m => d[m])) * 1.1]).range([height, 0]);

    svg.append("g").attr("transform", `translate(0,${height})`).call(d3.axisBottom(x).tickFormat(d3.format("d")));
    svg.append("g").call(d3.axisLeft(y));

    svg.append("text").attr("class", "axis-label").attr("x", width/2).attr("y", height + 45).style("text-anchor", "middle").text("Year");
    svg.append("text").attr("class", "axis-label").attr("transform", "rotate(-90)").attr("x", -height/2).attr("y", -50).style("text-anchor", "middle").text("Consumption (kg per capita)");

    meatTypes.forEach(m => {
        svg.append("path").datum(yearlyAvg)
           .attr("fill", "none")
           .attr("stroke", color(m))
           .attr("stroke-width", 3)
           .attr("d", d3.line().x(d => x(d.Year)).y(d => y(d[m])));

        svg.selectAll(`.dot-${m.replace(/\s+/g, '-')}`)
           .data(yearlyAvg).enter().append("circle")
           .attr("cx", d => x(d.Year))
           .attr("cy", d => y(d[m]))
           .attr("r", 6)
           .attr("fill", color(m))
           .attr("opacity", 0) 
           .style("pointer-events", "all")
           .on("mouseover", (event, d) => {
               d3.select(event.currentTarget).attr("opacity", 1);
               tooltip.style("visibility", "visible")
                      .html(`<strong>${m}</strong><br>Year: ${d.Year}<br>Avg: ${d[m].toFixed(1)}kg`);
           })
           .on("mousemove", (event) => tooltip.style("top", (event.pageY-10)+"px").style("left",(event.pageX+10)+"px"))
           .on("mouseout", (event) => {
               d3.select(event.currentTarget).attr("opacity", 0);
               tooltip.style("visibility", "hidden");
           });
    });
}

// --- SCATTER PLOT ---
function renderScatter(yearData) {
    d3.select("#scatter-plot").html("");
    const fullSvg = d3.select("#scatter-plot")
        .append("svg")
        .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`);
    
    const svg = fullSvg.append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLog().domain([300, 160000]).range([0, width]);
    const y = d3.scaleLinear().domain([0, 180]).range([height, 0]);

    const xAxis = d3.axisBottom(x).ticks(5, "~s");
    const yAxis = d3.axisLeft(y);

    const gX = svg.append("g").attr("transform", `translate(0,${height})`).call(xAxis);
    const gY = svg.append("g").call(yAxis);

    svg.append("text").attr("class", "axis-label").attr("x", width/2).attr("y", height + 45).style("text-anchor", "middle").text("GDP per Capita (USD, Log Scale)");
    svg.append("text").attr("class", "axis-label").attr("transform", "rotate(-90)").attr("x", -height/2).attr("y", -50).style("text-anchor", "middle").text("Total Meat (kg per capita)");

    svg.append("defs").append("clipPath")
        .attr("id", "clip")
        .append("rect")
        .attr("width", width)
        .attr("height", height);

    const circleGroup = svg.append("g")
        .attr("clip-path", "url(#clip)");

    const circles = circleGroup.selectAll("circle")
        .data(yearData).enter().append("circle")
        .attr("cx", d => x(d.GDP_PPP_Per_Capita))
        .attr("cy", d => y(d.Total))
        .attr("r", 5)
        .attr("fill", totalMeatColor)
        .attr("opacity", 0.6)
        .attr("stroke", "white")
        .on("mouseover", (event, d) => {
            d3.select(event.currentTarget).attr("opacity", 1).attr("stroke", "#333");
            tooltip.style("visibility", "visible")
                   .html(`<strong>${d.Country}</strong><br>
                          Total Meat: ${d.Total.toFixed(1)}kg<br>
                          GDP: $${Math.round(d.GDP_PPP_Per_Capita).toLocaleString()}`);
        })
        .on("mousemove", (event) => {
            tooltip.style("top", (event.pageY - 10) + "px")
                   .style("left", (event.pageX + 10) + "px");
        })
        .on("mouseout", (event) => {
            d3.select(event.currentTarget).attr("opacity", 0.6).attr("stroke", "white");
            tooltip.style("visibility", "hidden");
        });

    const zoom = d3.zoom()
        .scaleExtent([1, 20])
        .translateExtent([[0, 0], [width, height]])
        .on("zoom", (event) => {
            const newX = event.transform.rescaleX(x);
            const newY = event.transform.rescaleY(y);
            gX.call(xAxis.scale(newX));
            gY.call(yAxis.scale(newY));
            circles.attr("cx", d => newX(d.GDP_PPP_Per_Capita)).attr("cy", d => newY(d.Total));
        });

    fullSvg.call(zoom);
}

// --- STACKED BAR CHART ---
function renderStackedBar(yearData) {
    const svg = createSVG("#stacked-bar");
    const contGroup = d3.groups(yearData.filter(d => d.Continent), d => d.Continent).map(([c, g]) => {
        let res = { Continent: c };
        meatTypes.forEach(m => res[m] = d3.mean(g, d => d[m]));
        return res;
    });

    const stack = d3.stack().keys(meatTypes)(contGroup);
    const x = d3.scaleBand().domain(contGroup.map(d => d.Continent)).range([0, width]).padding(0.3);
    const y = d3.scaleLinear().domain([0, 150]).range([height, 0]);

    svg.append("g").attr("transform", `translate(0,${height})`).call(d3.axisBottom(x));
    svg.append("g").call(d3.axisLeft(y));

    svg.append("text").attr("class", "axis-label").attr("x", width/2).attr("y", height + 45).style("text-anchor", "middle").text("Continent");
    svg.append("text").attr("class", "axis-label").attr("transform", "rotate(-90)").attr("x", -height/2).attr("y", -50).style("text-anchor", "middle").text("Avg Consumption (kg per capita)");

    svg.selectAll("g.layer").data(stack).enter().append("g")
       .attr("fill", d => color(d.key))
       .selectAll("rect").data(d => d).enter().append("rect")
       .attr("x", d => x(d.data.Continent)).attr("y", d => y(d[1])).attr("height", d => y(d[0]) - y(d[1])).attr("width", x.bandwidth())
       .on("mouseover", (event, d) => {
           let html = `<strong>${d.data.Continent}</strong><hr style="margin:5px 0; border:0; border-top:1px solid #eee">`;
           meatTypes.forEach(m => {
               html += `<div style="display:flex; justify-content:space-between; gap:15px; font-size:12px;">
                            <span>${m}:</span>
                            <strong>${d.data[m].toFixed(1)}kg</strong>
                        </div>`;
           });
           tooltip.style("visibility", "visible").html(html);
       })
       .on("mousemove", (event) => tooltip.style("top", (event.pageY-10)+"px").style("left",(event.pageX+10)+"px"))
       .on("mouseout", () => tooltip.style("visibility", "hidden"));
}

// --- TOP 10 BAR CHART ---
function renderTop10(yearData) {
    const localLeft = 150; 
    const localWidth = (width + margin.left + margin.right) - localLeft - margin.right;
    
    d3.select("#bar-chart").html("");
    const svg = d3.select("#bar-chart")
        .append("svg")
        .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
        .append("g").attr("transform", `translate(${localLeft},${margin.top})`);

    const top10 = yearData.sort((a,b) => b.Total - a.Total).slice(0, 10);
    const x = d3.scaleLinear().domain([0, d3.max(top10, d => d.Total) || 100]).range([0, localWidth]);
    const y = d3.scaleBand().domain(top10.map(d => d.Country)).range([0, height]).padding(0.2);

    svg.append("g").attr("transform", `translate(0,${height})`).call(d3.axisBottom(x));
    svg.append("g").call(d3.axisLeft(y));

    svg.append("text").attr("class", "axis-label").attr("x", localWidth/2).attr("y", height + 45).style("text-anchor", "middle").text("Total Meat Consumption (kg per capita)");
    svg.append("text").attr("class", "axis-label").attr("transform", "rotate(-90)").attr("x", -height/2).attr("y", -140).style("text-anchor", "middle").text("Country");

    svg.selectAll("rect").data(top10).enter().append("rect")
        .attr("y", d => y(d.Country)).attr("x", 0).attr("width", d => x(d.Total)).attr("height", y.bandwidth())
        .attr("fill", totalMeatColor)
        .on("mouseover", (event, d) => {
            tooltip.style("visibility", "visible").html(`<strong>${d.Country}</strong><br>Total Consumption: ${d.Total.toFixed(1)}kg`);
        })
        .on("mousemove", (event) => tooltip.style("top", (event.pageY-10)+"px").style("left",(event.pageX+10)+"px"))
        .on("mouseout", () => tooltip.style("visibility", "hidden"));
}