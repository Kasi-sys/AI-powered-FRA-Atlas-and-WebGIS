
const stateData = {
  "Madhya Pradesh": { risk: "Medium", successRate: 79 },
  Tripura: { risk: "Low", successRate: 92 },
  Odisha: { risk: "Low", successRate: 85 },
  Telangana: { risk: "Low", successRate: 90 },
};
function getStateData(stateName) {
  return stateData[stateName] || null;
}
function getAllStates() {
  return Object.keys(stateData);
}
function getRiskColor(risk) {
  switch (risk) {
    case "Low":
      return "#2f8f5b";
    case "Medium":
      return "#ffa500";
    case "High":
      return "#ff0000";
    default:
      return "#cccccc"; 
  }
}
