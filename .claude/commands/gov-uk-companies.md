---
name: gov-uk-companies
description: Fetch and list 10 companies from the UK Companies House public register on gov.uk, showing all available attributes for each company.
allowed-tools: [WebFetch, WebSearch]
---

Go to https://find-and-update.company-information.service.gov.uk/ on GOV.UK Companies House.

Search for and fetch 10 active UK companies from the register. For each company, list ALL available attributes returned, including but not limited to:

- Company name
- Company number
- Company status (e.g. Active, Dissolved)
- Company type (e.g. Private limited company)
- Date of incorporation
- Registered office address (full address)
- Nature of business / SIC codes
- Last accounts made up to
- Next accounts due
- Last confirmation statement
- Next confirmation statement due
- Any other fields present in the record

Present the results as a numbered list (1–10), with each company's attributes clearly labelled. Use the WebFetch tool to retrieve real data from the GOV.UK Companies House website or its API at https://api.company-information.service.gov.uk/search/companies?q=limited&items_per_page=10
