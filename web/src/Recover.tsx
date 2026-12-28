import { Component, type ReactNode } from 'react';
import { Mark } from './ui/kit.tsx';

/** Shown instead of a blank page if a screen crashes. */
export class Recover extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="alone">
        <span className="brand"><Mark /> Vouch</span>
        <section className="card pad">
          <h1>This page stopped working</h1>
          <p>Reload to carry on. If you just sent something, check Activity before you send it again.</p>
          <button type="button" className="primary block" onClick={() => window.location.reload()}>Reload</button>
        </section>
      </main>
    );
  }
}
