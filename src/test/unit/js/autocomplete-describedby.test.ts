/**
 * @jest-environment jsdom
 */

const INPUT_ID = 'document-type';
const ASSISTIVE_HINT_ID = `${INPUT_ID}__assistiveHint`;

jest.mock('accessible-autocomplete', () => {
  return jest.fn((options: { element: HTMLElement; id: string }) => {
    // Mimic the DOM accessible-autocomplete renders: the input (described by its
    // assistive hint while the query is empty) and the hidden assistive hint element.
    options.element.innerHTML = `
      <input id="${options.id}" aria-describedby="${options.id}__assistiveHint" />
      <ul id="${options.id}__listbox"></ul>
      <span id="${options.id}__assistiveHint" style="display: none">Instructions</span>
    `;
  });
});

const flushMutations = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

const renderPage = (describedBy: string | null): void => {
  document.body.innerHTML = `
    <div id="${INPUT_ID}-hint">Hint</div>
    <p id="${INPUT_ID}-error">Error</p>
    <div data-autocomplete data-input-id="${INPUT_ID}" ${describedBy ? `data-describedby="${describedBy}"` : ''}>
      <div id="${INPUT_ID}-container"></div>
    </div>
  `;
};

const getInput = (): HTMLInputElement => document.getElementById(INPUT_ID) as HTMLInputElement;

const initAutocomplete = async (): Promise<void> => {
  const module = await import('../../../main/js/autocomplete');
  module.initAutocomplete();
};

describe('autocomplete aria-describedby', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('associates the hint, error and autocomplete instructions with the empty input on load', async () => {
    renderPage(`${INPUT_ID}-hint ${INPUT_ID}-error`);
    await initAutocomplete();

    expect(getInput().getAttribute('aria-describedby')).toBe(
      `${INPUT_ID}-hint ${INPUT_ID}-error ${ASSISTIVE_HINT_ID}`
    );
  });

  it('keeps the hint and error when the autocomplete removes its instructions after typing', async () => {
    renderPage(`${INPUT_ID}-hint ${INPUT_ID}-error`);
    await initAutocomplete();

    // accessible-autocomplete removes the attribute once the query is not empty
    getInput().removeAttribute('aria-describedby');
    await flushMutations();

    expect(getInput().getAttribute('aria-describedby')).toBe(`${INPUT_ID}-hint ${INPUT_ID}-error`);
  });

  it('keeps the hint and error when the autocomplete restores its instructions after clearing', async () => {
    renderPage(`${INPUT_ID}-hint ${INPUT_ID}-error`);
    await initAutocomplete();

    getInput().removeAttribute('aria-describedby');
    await flushMutations();
    getInput().setAttribute('aria-describedby', ASSISTIVE_HINT_ID);
    await flushMutations();

    expect(getInput().getAttribute('aria-describedby')).toBe(
      `${INPUT_ID}-hint ${INPUT_ID}-error ${ASSISTIVE_HINT_ID}`
    );
  });

  it('does not duplicate ids', async () => {
    renderPage(`${INPUT_ID}-hint ${INPUT_ID}-error`);
    await initAutocomplete();

    getInput().setAttribute('aria-describedby', `${ASSISTIVE_HINT_ID} ${INPUT_ID}-error`);
    await flushMutations();

    const ids = getInput().getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids).toHaveLength(new Set(ids).size);
  });

  it('leaves the autocomplete default when no descriptions are configured', async () => {
    renderPage(null);
    await initAutocomplete();

    expect(getInput().getAttribute('aria-describedby')).toBe(ASSISTIVE_HINT_ID);
  });
});
