export const engineContextId = "zeno:bfv:n4096:t20:tc128:v1";
export const engineOperations = {
    add: "Addition",
    subtract: "Subtraction",
    multiply: "Multiplication",
};
export function isEngineOperation(value) {
    return typeof value === "string" && Object.hasOwn(engineOperations, value);
}
export function inputValue(value) {
    if (!Number.isInteger(value) || value < 0 || value > 255)
        throw new Error("Enter an integer from 0 through 255.");
    return value;
}
