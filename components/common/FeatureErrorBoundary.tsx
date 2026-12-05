'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface FeatureErrorBoundaryProps {
  name?: string;
  children: React.ReactNode;
}

interface FeatureErrorBoundaryState {
  hasError: boolean;
}

/** Isolates runtime errors to a single feature section so the rest of the app never crashes. */
export class FeatureErrorBoundary extends React.Component<
  FeatureErrorBoundaryProps,
  FeatureErrorBoundaryState
> {
  constructor(props: FeatureErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): FeatureErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error(`[FeatureErrorBoundary:${this.props.name || 'section'}]`, error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-white/10 bg-neutral-950 p-6 text-center text-white">
          <AlertTriangle className="mx-auto mb-3 size-6 text-amber-400" aria-hidden="true" />
          <p className="text-sm font-medium">
            {this.props.name ? `${this.props.name} could not load.` : 'Something went wrong here.'}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default FeatureErrorBoundary;
