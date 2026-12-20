import { useState } from 'react';

/**
 * Inline form validation.
 *
 *   const v = useValidation(form, validateLogin);
 *   <Field label="Email" error={v.error('email')}><input {...v.bind('email')} … /></Field>
 *   onSubmit: if (!v.check(e.currentTarget)) return;
 *
 * A message shows once the person leaves a field they typed in, or after they press submit,
 * and goes away as soon as the value is right.
 */
export default function useValidation(values, validate) {
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [rejected, setRejected] = useState({}); // messages from the API, kept until that value changes
  const errors = validate(values);

  return {
    error(name) {
      if ((submitted || touched[name]) && errors[name]) return errors[name];
      return rejected[name]?.value === values[name] ? rejected[name]?.message : undefined;
    },
    bind: (name) => ({
      name,
      onBlur: (e) => {
        if (e.target.value && !touched[name]) setTouched((t) => ({ ...t, [name]: true }));
      },
    }),
    /** True when every field is right. Otherwise shows all messages and moves focus to the first one. */
    check(formEl) {
      setSubmitted(true);
      const firstInvalid = [...formEl.elements].find((el) => el.name && errors[el.name]);
      firstInvalid?.focus();
      return !Object.values(errors).some(Boolean);
    },
    /** Shows an error the API returned next to the field it is about. */
    reject(name, message) {
      setRejected((r) => ({ ...r, [name]: { value: values[name], message } }));
    },
    reset() {
      setTouched({});
      setSubmitted(false);
      setRejected({});
    },
  };
}
