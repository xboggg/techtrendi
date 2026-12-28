// The new message checker + Link Inspector on /security and /tools/ghana-scam-checker.
// OFF unless the build is made with VITE_SAFETY_CHECKER=1; off means the original checkers.
export const SAFETY_CHECKER_ON = import.meta.env.VITE_SAFETY_CHECKER === "1";
