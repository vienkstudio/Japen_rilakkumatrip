/* 中文街道底圖：OpenFreeMap 向量圖磚（OpenStreetMap 資料、OpenMapTiles 結構，免金鑰）。
   地名優先用繁體中文，沒有才用日文原名；只留道路、鐵路、車站、水域、綠地，避免和景點圖釘搶版面。 */
window.ATLAS_MAP_STYLE = (() => {
"use strict";
const name = ["coalesce", ["get", "name:zh-Hant"], ["get", "name:ja"], ["get", "name"]];
const w = (...s) => ["interpolate", ["exponential", 1.5], ["zoom"], ...s];
const road = (id, classes, min, color, casing, width) => {
  const base = {source: "o", "source-layer": "transportation", minzoom: min, filter: ["in", ["get", "class"], ["literal", classes]], layout: {"line-cap": "round", "line-join": "round"}};
  return [
    {...base, id: id + "-case", type: "line", paint: {"line-color": casing, "line-width": w(...width.map((v, i) => i % 2 ? v + 1.6 : v))}},
    {...base, id, type: "line", paint: {"line-color": color, "line-width": w(...width)}}
  ];
};
const label = (id, layer, filter, min, max, size, color, extra = {}, halo = "#ffffff") => ({
  id, type: "symbol", source: "o", "source-layer": layer, minzoom: min, maxzoom: max, ...(filter ? {filter} : {}),
  layout: {"text-field": name, "text-font": ["Noto Sans Regular"], "text-size": size, "text-max-width": 8, "text-padding": 6, ...extra},
  paint: {"text-color": color, "text-halo-color": halo, "text-halo-width": 1.6}
});
const cls = (...c) => ["in", ["get", "class"], ["literal", c]];
return {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {o: {type: "vector", url: "https://tiles.openfreemap.org/planet",
    attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}},
  layers: [
    {id: "bg", type: "background", paint: {"background-color": "#f7f5f0"}},
    {id: "wood", type: "fill", source: "o", "source-layer": "landcover", filter: cls("wood"), paint: {"fill-color": "#d9e9cf", "fill-opacity": .65}},
    {id: "grass", type: "fill", source: "o", "source-layer": "landcover", filter: cls("grass", "farmland"), paint: {"fill-color": "#e8f1de", "fill-opacity": .6}},
    {id: "resi", type: "fill", source: "o", "source-layer": "landuse", filter: cls("residential", "suburb", "neighbourhood"), maxzoom: 14, paint: {"fill-color": "#ebe7df", "fill-opacity": .7}},
    {id: "park", type: "fill", source: "o", "source-layer": "park", minzoom: 11, paint: {"fill-color": "#c9e6bd", "fill-opacity": .5}},
    {id: "water", type: "fill", source: "o", "source-layer": "water", paint: {"fill-color": "#aad4ee"}},
    {id: "river", type: "line", source: "o", "source-layer": "waterway", minzoom: 9, paint: {"line-color": "#aad4ee", "line-width": w(9, .6, 14, 2, 18, 6)}},
    {id: "bldg", type: "fill", source: "o", "source-layer": "building", minzoom: 14.5, paint: {"fill-color": "#e6e1d8", "fill-outline-color": "#d6d0c4"}},
    {id: "path", type: "line", source: "o", "source-layer": "transportation", minzoom: 15, filter: cls("path"), paint: {"line-color": "#cfc6b6", "line-width": 1.2, "line-dasharray": [2, 2]}},
    ...road("minor", ["minor", "service"], 13, "#ffffff", "#dfd9cd", [13, .8, 16, 5, 19, 16]),
    ...road("tert", ["tertiary", "secondary"], 10.5, "#ffffff", "#d8d1c3", [10, .8, 14, 4, 18, 18]),
    ...road("prim", ["primary", "trunk"], 8, "#ffeebb", "#e6cf8d", [8, .6, 13, 3.6, 18, 20]),
    ...road("moto", ["motorway"], 6, "#fbd38d", "#dfa652", [6, .6, 12, 3, 18, 20]),
    {id: "rail", type: "line", source: "o", "source-layer": "transportation", minzoom: 7.5, filter: cls("rail", "transit"), paint: {"line-color": "#76808f", "line-width": w(8, .7, 13, 2, 17, 4)}},
    {id: "rail-d", type: "line", source: "o", "source-layer": "transportation", minzoom: 12, filter: cls("rail"), paint: {"line-color": "#ffffff", "line-width": w(12, .8, 17, 2.4), "line-dasharray": [4, 4]}},
    {id: "pref", type: "line", source: "o", "source-layer": "boundary", filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]], paint: {"line-color": "#a69bb3", "line-width": w(5, .8, 12, 2), "line-dasharray": [3, 2]}},
    label("sea", "water_name", null, 5, 14, 12, "#4d86ab", {"text-letter-spacing": .1}, "#d8ecf8"),
    label("roadname", "transportation_name", cls("primary", "trunk", "secondary", "tertiary"), 14, 20, 11, "#7d7466", {"symbol-placement": "line"}),
    label("quarter", "place", cls("suburb", "quarter"), 14, 17, 11, "#8a888f"),
    label("block", "place", cls("neighbourhood"), 16.5, 20, 11, "#8a888f"),
    label("village", "place", cls("village"), 11, 15, 11.5, "#6c6b72"),
    label("peak", "mountain_peak", ["<=", ["get", "rank"], 2], 10, 16, 11, "#5f7a4b", {"text-field": ["concat", "▲ ", name]}),
    {id: "sta-dot", type: "circle", source: "o", "source-layer": "poi", minzoom: 12, filter: ["all", cls("railway"), ["in", ["get", "subclass"], ["literal", ["station", "halt", "subway", "tram_stop"]]], ["any", [">=", ["zoom"], 14], ["!=", ["get", "subclass"], "tram_stop"]]],
      paint: {"circle-radius": w(12, 2.4, 16, 5), "circle-color": "#ffffff", "circle-stroke-color": "#34507a", "circle-stroke-width": 1.8}},
    label("sta", "poi", ["all", cls("railway"), ["in", ["get", "subclass"], ["literal", ["station", "halt", "subway"]]]], 12, 20, ["interpolate", ["linear"], ["zoom"], 12, 11, 16, 13.5], "#2c4770", {"text-variable-anchor": ["top", "bottom", "left", "right"], "text-radial-offset": .6, "text-justify": "auto", "text-padding": 2, "text-font": ["Noto Sans Bold"]}),
    label("airport", "aerodrome_label", ["has", "iata"], 9, 16, 12, "#4b5f86", {"text-field": ["concat", "✈ ", name]}),
    label("town", "place", cls("town"), 9, 14, 12.5, "#55545b"),
    label("city", "place", cls("city"), 6.5, 14, ["interpolate", ["linear"], ["zoom"], 7, 12, 12, 16], "#3b3a40", {"text-font": ["Noto Sans Bold"]})
  ]
};
})();
