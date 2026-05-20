import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const tableMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <div class="milkdown">
        <div class="tableWrapper">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Alice</td>
                <td>Engineer</td>
                <td>Active</td>
              </tr>
              <tr>
                <td>Bob</td>
                <td>Designer</td>
                <td>Inactive</td>
              </tr>
              <tr>
                <td>Carol</td>
                <td>PM</td>
                <td>Active</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </body>
  </html>
`;

describe('table renderer visual', () => {
  it('snapshots table in light mode', () => {
    expect(renderSnapshot(tableMarkup('light'))).toMatchSnapshot();
  });

  it('snapshots table in dark mode', () => {
    expect(renderSnapshot(tableMarkup('dark'))).toMatchSnapshot();
  });
});
