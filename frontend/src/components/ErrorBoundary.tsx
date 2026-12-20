import { Component, type ReactNode } from "react";
import { ErrorBox } from "./StatusLine";

/** Impede que uma falha numa seção derrube a página inteira. */
export class ErrorBoundary extends Component<{ children: ReactNode; label: string }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorBox
          message={`A seção "${this.props.label}" encontrou um erro: ${this.state.error.message}`}
          onRetry={() => this.setState({ error: null })}
        />
      );
    }
    return this.props.children;
  }
}
