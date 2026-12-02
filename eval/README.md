# Evaluation set

`questions.csv` will hold 20 real club questions (EB, history, projects, events) with expected answers,
plus 5 off-topic questions the bot should refuse. Columns:

`id,question,expected_answer,expected_source,type(in_scope|off_topic)`

Record the assistant's score here after each evaluation run.
