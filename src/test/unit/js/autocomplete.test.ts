/**
 * @jest-environment jsdom
 */

type SourceFn = (query: string, populateResults: (results: string[]) => void) => Promise<void> | void;

let capturedSource: SourceFn | null = null;

const DUMMY_QUERY_DATA = [
  { id: 1, label: 'Bank statements', value: 'bank-statements', aliases: ['money'] },
  { id: 2, label: 'Payslips', value: 'payslips', aliases: ['salary'] },
  { id: 99, label: 'Other document', value: 'other-document', aliases: [] }
];

jest.mock('accessible-autocomplete', () => {
  return jest.fn((options: { source: SourceFn }) => {
    capturedSource = options.source;
  });
});

describe('autocomplete caching', () => {
  beforeEach(() => {
    jest.resetModules();
    capturedSource = null;
    document.body.innerHTML = `
      <div data-autocomplete>
        <div id="document-type-container"></div>
      </div>
    `;
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  async function initAndGetSource(): Promise<SourceFn> {
    const { initAutocomplete } = await import('../../../main/js/autocomplete');
    initAutocomplete();

    if (!capturedSource) {
      throw new Error('Expected source callback to be configured');
    }

    return capturedSource;
  }

  it('fetches the dataset only once across different queries.', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => DUMMY_QUERY_DATA,
    } as Response);

    const source = await initAndGetSource();

    await source('bank', jest.fn());
    await source('payslips', jest.fn());

    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('clears dataset cache when selected document types change', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => DUMMY_QUERY_DATA,
    } as Response);

    const source = await initAndGetSource();

    await source('bank', jest.fn());
    document.dispatchEvent(new CustomEvent('document-types:changed', { bubbles: true }));
    await source('payslips', jest.fn());

    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('filters document types by label', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => DUMMY_QUERY_DATA,
    } as Response);

    const source = await initAndGetSource();
    const populateResults = jest.fn();

    await source('bank', populateResults);

    expect(populateResults).toHaveBeenCalledWith(['Bank statements']);
  });

  it('filters document types by alias', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => DUMMY_QUERY_DATA,
    } as Response);

    const source = await initAndGetSource();
    const populateResults = jest.fn();

    await source('salary', populateResults);

    expect(populateResults).toHaveBeenCalledWith(['Payslips']);
  });

  it('returns Other document when no matches are found', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => DUMMY_QUERY_DATA,
    } as Response);

    const source = await initAndGetSource();
    const populateResults = jest.fn();

    await source('xyz123nonexistent', populateResults);

    expect(populateResults).toHaveBeenCalledWith(['Other document']);
  });

  it('does not fetch dataset until the user starts typing', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => DUMMY_QUERY_DATA,
    } as Response);

    const source = await initAndGetSource();

    await source('', jest.fn());

    expect(global.fetch).not.toHaveBeenCalled();

    await source('b', jest.fn());

    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
