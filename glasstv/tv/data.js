// What's on this TV. Every app but the Glass ones is invented, and so is every show.
const SHOWS = {
  cat:      { accent: "#f2607a", foot: "#6c1f4b", at: .68 },
  tide:     { accent: "#ff6a4d", foot: "#0a4e66", at: .62 },
  city:     { accent: "#9a72e8", foot: "#2a2068", at: .72 },
  planes:   { accent: "#2f9fe0", foot: "#4fa6c9", at: .66 },
  dune:     { accent: "#e98a4b", foot: "#8e3a17", at: .66 },
  rocket:   { accent: "#e2513f", foot: "#1f9c8f", at: .66 },
  whale:    { accent: "#27a0c4", foot: "#0f4f8a", at: .66 },
  peaks:    { accent: "#e07aa0", foot: "#4a2a66", at: .44 },
  mushroom: { accent: "#f0523f", foot: "#1d5a3c", at: .68 },
  coffee:   { accent: "#e2553d", foot: "#8f4a2c", at: .67 },
  meadow:   { accent: "#8fae3c", foot: "#5c8c3a" },
  lemon:    { accent: "#f2c52e", foot: "#2f62dc" }
};
const APPS = {
  kino:       { name: "kino",       color: "#dc2a3f", art: "cat",    title: "Nine Lives",         line: "Season 2 is out" },
  northlight: { name: "Northlight", color: "#1f5fb8", art: "tide",   title: "Low Tide",           line: "New episode today" },
  glasscast:  { name: "GlassCast",  color: "#b05ce8", art: "city",   title: "Last Stop, First Light", line: "Night Bus, 33 min left" },
  beam:       { name: "beam",       color: "#1fae83", art: "planes", title: "Paper Planes",       line: "On now, until 5:30" },
  atlas:      { name: "Atlas",      color: "#e2873f", art: "dune",   title: "The Long Way Round", line: "All six parts" },
  arcadia:    { name: "arcadia",    color: "#f0b42a", art: "rocket", title: "Small Rockets",      line: "3 new episodes" },
  cloud:      { name: "구름티비",     color: "#4aa8f5" },
  tempo:      { name: "tempo",      color: "#9cc42a" },
  glassbook:  { name: "GlassBook",  color: "#f3873a" },
  orbit:      { name: "Orbit",      color: "#1c9a58" },
  frame:      { name: "Frame",      color: "#6f7fd8" },
  zest:       { name: "zest",       color: "#6fb04f" },
  sing:       { name: "노래방",       color: "#ff3d81" },
  hush:       { name: "hush",       color: "#4a48a0" },
  museum:     { name: "Museum",     color: "#d8583a" },
  ember:      { name: "ember",      color: "#e8692e" },
  news:       { name: "The Daily",  color: "#a58a5a" },
  files:      { name: "Files",      color: "#5a6bf5" }
};
const DOCK = ["kino", "northlight", "glasscast", "beam", "atlas", "arcadia"];
const REST = ["cloud", "tempo", "glassbook", "orbit", "frame", "zest", "sing", "hush", "museum", "ember", "news", "files"];
const WATCHING = [
  { art: "whale",    title: "The Big Quiet",       line: "Atlas, 24 min left",       done: .56 },
  { art: "peaks",    title: "Above the Treeline",  line: "S1 E4, 12 min left",       done: .74 },
  { art: "mushroom", title: "Toadstool Lane",      line: "S3 E2, 18 min left",       done: .22 },
  { art: "coffee",   title: "Morning Pour",        line: "zest, 6 min left",         done: .62 },
  { art: "tide",     title: "Low Tide",            line: "S2 E1, 41 min left",       done: .16 },
  { art: "rocket",   title: "Small Rockets",       line: "S1 E9, 8 min left",        done: .48 },
  { art: "cat",      title: "Nine Lives",          line: "S1 E10, 3 min left",       done: .93 }
];
const LISTENING = [
  { art: "city",     title: "Night Bus",     line: "33 min left", done: .30, playing: true },
  { art: "meadow",   title: "Wild Hours",    line: "2 new" },
  { art: "lemon",    title: "Lemon Club",    line: "New today" },
  { art: "dune",     title: "Dune Radio",    line: "47 min" },
  { art: "peaks",    title: "Far Ridge",     line: "12 min left", done: .7 },
  { art: "coffee",   title: "Slow Mornings", line: "New today" },
  { art: "mushroom", title: "Small Woods",   line: "3 new" },
  { art: "whale",    title: "Whale Hours",   line: "1 hr 4 min" }
];
const NOW = { art: "city", title: "Last Stop, First Light", line: "Night Bus", done: .30 };
// What can be behind it all (GlassCast's own). [dusk] ones are dark whatever the look is.
const BEHIND = {
  art:     { name: "Show Colors" },
  CLEAR:   { name: "Clear",   sky: true, accent: "#2F86DC", foot: "#6fb4ea", mark: "clear",  now: "21°", say: "Clear" },
  SUNRISE: { name: "Sunrise", sky: true, accent: "#CB5F8E", foot: "#8b8fdc", mark: "partly", now: "9°",  say: "Clear" },
  SUNSET:  { name: "Sunset",  sky: true, accent: "#E36F45", foot: "#c4626a", mark: "clear",  now: "17°", say: "Clear" },
  CLOUDY:  { name: "Cloudy",  sky: true, accent: "#5F80A8", foot: "#8fa3bd", mark: "cloudy", now: "12°", say: "Cloudy" },
  RAIN:    { name: "Rain",    sky: true, dusk: true, accent: "#4E93D9", foot: "#24384f", mark: "rain", now: "8°", say: "Rain" },
  STORM:   { name: "Storm",   sky: true, dusk: true, accent: "#8A7BFF", foot: "#322f63", mark: "storm", now: "11°", say: "Storms" },
  SNOW:    { name: "Snow",    sky: true, accent: "#4F9BD6", foot: "#a9c6e4", mark: "snow", now: "-1°", say: "Snow" },
  NIGHT:   { name: "Night",   sky: true, dusk: true, accent: "#8C86F2", foot: "#232048", mark: "night", now: "-2°", say: "Clear" },
  COOKIES:      { name: "Cookies",      accent: "#9B4ED0", foot: "#5b4a9c" },
  DEWDROPS:     { name: "Dewdrops",     accent: "#8a6fe0", foot: "#4d4480" },
  GLASS_PETALS: { name: "Glass Petals", accent: "#d0567a", foot: "#5a4a94" },
  LEMON_GROVE:  { name: "Lemon Grove",  accent: "#d8a81e", foot: "#5f7a34" },
  WILDFLOWERS:  { name: "Wildflowers",  accent: "#d4503c", foot: "#3f7a48" },
  KELP_GARDEN:  { name: "Kelp Garden",  accent: "#3f9a86", foot: "#3a6a7a" }
};
const WEEK = [["Today", "night", "3°", "-4°"], ["Thu", "clear", "5°", "-3°"], ["Fri", "cloudy", "4°", "-1°"], ["Sat", "snow", "0°", "-6°"], ["Sun", "partly", "2°", "-5°"]];
