import { describe, expect, it } from '@jest/globals';

import { generatePrivacyPolicyContent } from '../../../../main/views/privacy-policy/content';
import { expectLocalizedContentContract } from '../../helpers/localized-content-contract';

describe('privacy policy content', () => {
  it('selects localized version of the content', () => {
    expectLocalizedContentContract(
      generatePrivacyPolicyContent,
      content => {
        expect(content.title).toBe('Privacy notice');
      },
      content => {
        expect(content.title).toBe('Hysbysiad preifatrwydd');
      }
    );
  });
});
