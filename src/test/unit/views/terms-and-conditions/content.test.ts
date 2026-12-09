import { describe, expect, it } from '@jest/globals';

import { generateTermsAndConditionsContent } from '../../../../main/views/terms-and-conditions/content';
import { expectLocalizedContentContract } from '../../helpers/localized-content-contract';

describe('terms and conditions content', () => {
  it('selects localized version of the content', () => {
    expectLocalizedContentContract(
      generateTermsAndConditionsContent,
      content => {
        expect(content.title).toBe('Terms and conditions');
      },
      content => {
        expect(content.title).toBe('Telerau ac amodau');
      }
    );
  });
});
