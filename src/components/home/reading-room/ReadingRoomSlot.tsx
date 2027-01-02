import { Component, type ReactNode } from "react";
import { latestEdition, type Room } from "@/lib/readingRoom";
import { ReadingRoom } from "./ReadingRoom";

interface Props {
  room: Room | null;
  onHold: (held: boolean) => void;
  cover: (url: string | null | undefined) => string;
  fallbackImage: string;
  /** The earlier Guides section: shown when there is nothing to fill the Reading Room, or if it breaks. */
  children: ReactNode;
}

export class ReadingRoomSlot extends Component<Props, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() {
    const { room, children, ...rest } = this.props;
    if (this.state.broken || !room || !room.pages.length || !latestEdition(room)) return children;
    return <ReadingRoom room={room} {...rest} />;
  }
}
