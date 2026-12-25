import { useMessages } from "../locale";
import { shellMessages } from "./shellMessages";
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
  const { t } = useMessages(shellMessages);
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
          {t(text.helpTitle)}
        </h3>
        <button type="button" onClick={close}>
          {t(text.close)}
        </button>
      </header>
      <div className="help-columns">
        <section aria-labelledby="first-graph-title">
          <div className="guide-step" aria-live="polite" aria-atomic="true">
            <h4 id="first-graph-title">
              {current
                ? t("Step {current} of {total} · {label}", {
                    current: step + 1,
                    total: steps.length,
                    label: t(current.label),
                  })
                : t(text.saved)}
            </h4>
            <p id="guide-instruction">
              {t(current?.description ?? text.savedDescription)}
            </p>
          </div>
          <button
            type="button"
            className="primary"
            aria-describedby="guide-instruction"
            aria-disabled={disabled}
            onClick={disabled ? undefined : doStep}
          >
            {t(current?.label ?? text.openExperiments)}
          </button>
        </section>
        <div className="help-topics">
          <details>
            <summary>{t(text.experimentTitle)}</summary>
            <p>{t(text.experimentDescription)}</p>
          </details>
          <details>
            <summary>{t(text.keyboardTitle)}</summary>
            <p>{t(text.keyboardDescription)}</p>
          </details>
          <details>
            <summary>{t(text.settingsTitle)}</summary>
            <p>{t(text.settingsDescription)}</p>
          </details>
          <details>
            <summary>{t(text.toolsTitle)}</summary>
            <p>{t(text.toolsDescription)}</p>
          </details>
        </div>
      </div>
    </section>
  );
}
