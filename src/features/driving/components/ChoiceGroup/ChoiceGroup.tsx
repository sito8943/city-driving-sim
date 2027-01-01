import { Button } from "@sito/ui";

import "./styles.css";

type ChoiceGroupProps<T extends string> = {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  disabled?: boolean;
  onChange: (value: T) => void;
};

/** One choice out of a few, as a row of buttons */
export function ChoiceGroup<T extends string>({
  label,
  value,
  options,
  disabled = false,
  onChange,
}: ChoiceGroupProps<T>) {
  return (
    <div className="choice-group" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="choice-options">
        {options.map((option) => (
          <Button
            key={option.value}
            size="sm"
            disabled={disabled}
            color="primary"
            variant={option.value === value ? "submit" : "outlined"}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
