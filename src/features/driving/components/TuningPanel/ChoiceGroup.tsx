import { Button } from "@sito/ui";

type ChoiceGroupProps<T extends string> = {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
};

/** One choice out of a few, as a row of buttons */
export function ChoiceGroup<T extends string>({
  label,
  value,
  options,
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
