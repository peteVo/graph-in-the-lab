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
  return (
    <section
      className="workbench-help"
      id="workbench-help"
      aria-labelledby="workbench-help-title"
    >
      <header className="project-header">
        <h3 id="workbench-help-title">{text.helpTitle}</h3>
        <button type="button" onClick={close}>
          {text.close}
        </button>
      </header>
      <div className="help-columns">
        <section aria-labelledby="first-graph-title">
          <h4 id="first-graph-title">{text.firstGraph}</h4>
          <ol className="onboarding-steps">
            {steps.map(({ label, description }, index) => (
              <li
                key={label}
                aria-current={index === step ? "step" : undefined}
              >
                <strong>{label}</strong>
                <p>{description}</p>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="primary"
            disabled={disabled}
            onClick={doStep}
          >
            {steps[step]?.label ?? text.newGraph}
          </button>
        </section>
        <div className="help-topics">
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
