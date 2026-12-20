import { useEffect, useRef } from "react";
import { workbenchText as text } from "./workbenchStrings";

const steps = [
  { label: text.newGraph, description: text.startDescription },
  { label: text.addNode, description: text.nodeDescription },
  { label: text.connect, description: text.connectDescription },
  { label: text.saveGraph, description: text.saveDescription },
] as const;

type Props = {
  step: number;
  disabled: boolean;
  doStep: () => void;
  close: () => void;
};

export default function WorkbenchHelp({
  step,
  disabled,
  doStep,
  close,
}: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const current = steps[step];
  useEffect(() => {
    title.current?.focus();
  }, []);
  return (
    <section
      className="workbench-help"
      id="workbench-help"
      aria-labelledby="workbench-help-title"
    >
      <header className="project-header">
        <h3 id="workbench-help-title" ref={title} tabIndex={-1}>
          {text.helpTitle}
        </h3>
        <button type="button" onClick={close}>
          {text.close}
        </button>
      </header>
      <div className="help-columns">
        <section aria-labelledby="first-graph-title">
          <div className="guide-step" aria-live="polite" aria-atomic="true">
            <h4 id="first-graph-title">
              {current
                ? `Step ${step + 1} of ${steps.length} · ${current.label}`
                : text.saved}
            </h4>
            <p id="guide-instruction">
              {current?.description ?? text.savedDescription}
            </p>
          </div>
          <button
            type="button"
            className="primary"
            aria-describedby="guide-instruction"
            aria-disabled={disabled}
            onClick={disabled ? undefined : doStep}
          >
            {current?.label ?? text.openExperiments}
          </button>
        </section>
        <div className="help-topics">
          <details>
            <summary>{text.experimentTitle}</summary>
            <p>{text.experimentDescription}</p>
          </details>
          <details>
            <summary>{text.keyboardTitle}</summary>
            <p>{text.keyboardDescription}</p>
          </details>
          <details>
            <summary>{text.settingsTitle}</summary>
            <p>{text.settingsDescription}</p>
          </details>
          <details>
            <summary>{text.toolsTitle}</summary>
            <p>{text.toolsDescription}</p>
          </details>
        </div>
      </div>
    </section>
  );
}
