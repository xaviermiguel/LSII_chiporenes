type Props = {
  value: string;
  onChange: (value: string) => void;
  error?: string;
};

export function TagsField({ value, onChange, error }: Props) {
  return (
    <div className="form-field">
      <label htmlFor="tags">Tags (opcional)</label>
      <textarea
        id="tags"
        name="tags"
        rows={2}
        value={value}
        aria-invalid={!!error}
        aria-describedby={error ? 'tags-help tags-error' : 'tags-help'}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id="tags-help" className="muted-text">
        Separa los tags con comas. Usa comillas para un tag que contenga comas, por ejemplo «"rock, pop", directo».
      </p>
      {error && (
        <p id="tags-error" className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
