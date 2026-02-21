INSERT INTO prompt_templates (user_id, title, description, content, category, variables, is_public)
VALUES
  (NULL, 'Email Composer', 'Draft a professional email quickly', 'Write a professional email about {{topic}} to {{recipient}}. Tone: {{tone}}', 'writing', '[{"name":"topic","description":"Email topic"},{"name":"recipient","description":"Who the email is for"},{"name":"tone","description":"Desired tone"}]', true),
  (NULL, 'Blog Post Outline', 'Outline a blog post structure', 'Create a detailed blog post outline about {{topic}} targeting {{audience}}', 'writing', '[{"name":"topic","description":"Blog topic"},{"name":"audience","description":"Target audience"}]', true),
  (NULL, 'Product Description', 'Write a product description', 'Write a compelling product description for {{product}} highlighting {{key_features}}', 'writing', '[{"name":"product","description":"Product name"},{"name":"key_features","description":"Key features"}]', true),
  (NULL, 'Social Media Post', 'Create a social post', 'Create a {{platform}} post about {{topic}} in a {{tone}} tone', 'writing', '[{"name":"platform","description":"Social platform"},{"name":"topic","description":"Post topic"},{"name":"tone","description":"Tone"}]', true),

  (NULL, 'Code Review', 'Review code for issues', 'Review the following code for bugs, performance issues, and best practices:\n\n{{code}}', 'coding', '[{"name":"code","description":"Code to review"}]', true),
  (NULL, 'Bug Fix', 'Diagnose and fix a bug', 'I have a bug in my {{language}} code. Error: {{error_message}}\n\nCode:\n{{code}}', 'coding', '[{"name":"language","description":"Programming language"},{"name":"error_message","description":"Error message"},{"name":"code","description":"Code snippet"}]', true),
  (NULL, 'Unit Test Generator', 'Generate unit tests', 'Generate comprehensive unit tests for the following {{language}} code:\n\n{{code}}', 'coding', '[{"name":"language","description":"Programming language"},{"name":"code","description":"Code snippet"}]', true),
  (NULL, 'API Documentation', 'Create API docs', 'Generate REST API documentation for:\n\n{{endpoint_details}}', 'coding', '[{"name":"endpoint_details","description":"Endpoint details"}]', true),
  (NULL, 'Refactor', 'Refactor code for quality', 'Refactor this code for readability and maintainability:\n\n{{code}}', 'coding', '[{"name":"code","description":"Code to refactor"}]', true),

  (NULL, 'SWOT Analysis', 'Assess strengths and weaknesses', 'Perform a SWOT analysis for {{subject}} in the {{industry}} industry', 'analysis', '[{"name":"subject","description":"Subject"},{"name":"industry","description":"Industry"}]', true),
  (NULL, 'Data Interpretation', 'Analyze data and insights', 'Analyze the following data and provide key insights:\n\n{{data}}', 'analysis', '[{"name":"data","description":"Data to analyze"}]', true),
  (NULL, 'Competitor Analysis', 'Compare competitors', 'Compare {{product}} against {{competitors}} across features, pricing, and positioning', 'analysis', '[{"name":"product","description":"Product"},{"name":"competitors","description":"Competitors"}]', true),

  (NULL, 'Topic Summary', 'Summarize a topic', 'Provide a comprehensive summary of {{topic}} including key concepts and recent developments', 'research', '[{"name":"topic","description":"Topic"}]', true),
  (NULL, 'Fact Checker', 'Verify claims', 'Verify the following claims and provide reasoning:\n\n{{claims}}', 'research', '[{"name":"claims","description":"Claims to verify"}]', true),
  (NULL, 'Literature Review', 'Summarize research', 'Summarize the current state of research on {{topic}} including key findings', 'research', '[{"name":"topic","description":"Research topic"}]', true),

  (NULL, 'Story Starter', 'Start a story', 'Write the opening paragraph of a {{genre}} story set in {{setting}} featuring {{character_description}}', 'creative', '[{"name":"genre","description":"Story genre"},{"name":"setting","description":"Setting"},{"name":"character_description","description":"Character description"}]', true),
  (NULL, 'Brainstorm Ideas', 'Generate ideas', 'Generate {{count}} creative ideas for {{topic}} considering {{constraints}}', 'creative', '[{"name":"count","description":"Number of ideas"},{"name":"topic","description":"Topic"},{"name":"constraints","description":"Constraints"}]', true),
  (NULL, 'Character Builder', 'Create a character profile', 'Create a detailed character profile for a {{genre}} story', 'creative', '[{"name":"genre","description":"Genre"}]', true),

  (NULL, 'Meeting Summary', 'Summarize meeting notes', 'Summarize these meeting notes into action items and decisions:\n\n{{notes}}', 'business', '[{"name":"notes","description":"Meeting notes"}]', true),
  (NULL, 'Project Proposal', 'Write a proposal', 'Write a project proposal for {{project_name}} including objectives, timeline, and success metrics', 'business', '[{"name":"project_name","description":"Project name"}]', true),
  (NULL, 'OKR Generator', 'Create OKRs', 'Generate OKRs for {{team}} focused on {{goal}} for {{time_period}}', 'business', '[{"name":"team","description":"Team"},{"name":"goal","description":"Goal"},{"name":"time_period","description":"Time period"}]', true),

  (NULL, 'ELI5 Explainer', 'Explain simply', 'Explain {{topic}} as if I were 5 years old', 'general', '[{"name":"topic","description":"Topic"}]', true),
  (NULL, 'Pros and Cons', 'List pros and cons', 'List the pros and cons of {{topic}} with brief explanations', 'general', '[{"name":"topic","description":"Topic"}]', true),
  (NULL, 'Translation', 'Translate text', 'Translate from {{source_language}} to {{target_language}}:\n\n{{text}}', 'general', '[{"name":"source_language","description":"Source language"},{"name":"target_language","description":"Target language"},{"name":"text","description":"Text to translate"}]', true);
