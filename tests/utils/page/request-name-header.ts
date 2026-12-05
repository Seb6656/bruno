import { Page } from '../../../playwright';

/** The request name shown above the URL bar (location, name, rename input). */
export const buildRequestNameHeaderLocators = (page: Page) => ({
  root: () => page.getByTestId('request-name-header'),
  location: () => page.getByTestId('request-name-header-location'),
  name: () => page.getByTestId('request-name-header-name'),
  editButton: () => page.getByTestId('request-name-header-edit'),
  input: () => page.getByTestId('request-name-header-input'),
  error: () => page.getByTestId('request-name-header-error')
});
