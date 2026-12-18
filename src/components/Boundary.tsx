import { Component, type ReactNode } from "react";
export class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="empty">
        <h2>Couldn’t display this view</h2>
        <p>Reload the library. Your stored books have not been cleared.</p>
        <a href="/" className="primary">
          Return to library
        </a>
      </main>
    ) : (
      this.props.children
    );
  }
}
