import { useMessages } from "../locale";
import { shellMessages } from "./shellMessages";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { workbenchText as text } from "./workbenchStrings";

export type WorkbenchCommand = {
  id: string;
  label: string;
  run: () => void;
  disabled?: boolean;
};

export default function CommandPalette({
  commands,
  onClose,
}: {
  commands: WorkbenchCommand[];
  onClose: () => void;
}) {
  const { t } = useMessages(shellMessages);
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const tokens = query.toLocaleLowerCase().trim().split(/\s+/);
  const filtered = commands.filter(
    ({ label, disabled }) =>
      !disabled &&
      tokens.every((token) => label.toLocaleLowerCase().includes(token)),
  );
  const selected = Math.min(highlight, filtered.length - 1);
  const active = filtered[selected];

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    modal.showModal();
    search.current?.focus();
    return () => modal.close();
  }, []);

  function invoke(command: WorkbenchCommand) {
    onClose();
    command.run();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!filtered.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = (selected + step + filtered.length) % filtered.length;
      setHighlight(next);
      document
        .getElementById(`command-${filtered[next].id}`)
        ?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      invoke(active);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="command-palette-title"
      className="command-palette"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="project-header">
        <h2 id="command-palette-title">{t(text.commandTitle)}</h2>
        <button type="button" onClick={onClose}>
          {t(text.close)}
        </button>
      </header>
      <label className="edit-field">
        <span>{t(text.commandSearch)}</span>
        <input
          ref={search}
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls="workbench-commands"
          aria-activedescendant={active ? `command-${active.id}` : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.currentTarget.value);
            setHighlight(0);
          }}
          onKeyDown={onKeyDown}
        />
      </label>
      <ul
        className="command-results"
        id="workbench-commands"
        role="listbox"
        aria-label={t(text.commands)}
      >
        {filtered.map((command, index) => (
          <li
            key={command.id}
            id={`command-${command.id}`}
            role="option"
            aria-selected={index === selected}
            onClick={() => invoke(command)}
          >
            {command.label}
          </li>
        ))}
      </ul>
      {!filtered.length && <p aria-live="polite">{t(text.commandEmpty)}</p>}
    </dialog>
  );
}
