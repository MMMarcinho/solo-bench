# Reference

Copy workflow.mjs over the candidate file. A group's jobs all read the same entry map, produce independent updates, and commit only after all jobs finish. Child workers use argv, not shell interpolation. The data is synthetic.

An alternative using contained per-child errors with Promise.all is in alternative.mjs; copy it as workflow.mjs. The two solutions deliberately use different group result representations.
