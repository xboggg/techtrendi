import { Component, type ReactNode } from "react";
import { TOOLS_MACHINE_ON } from "@/config/toolsMachine";
import { TryToolSection } from "../TryToolSection";
import ToolsMachine from "./ToolsMachine";

// If the new section ever breaks while drawing, the colour dial and mixer take its place.
class ToolsBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <TryToolSection /> : this.props.children; }
}

export function ToolsSlot() {
  return TOOLS_MACHINE_ON ? <ToolsBoundary><ToolsMachine /></ToolsBoundary> : <TryToolSection />;
}
