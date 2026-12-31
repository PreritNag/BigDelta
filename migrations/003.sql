CREATE TRIGGER IF NOT EXISTS queue_run AFTER INSERT ON agent_runs WHEN new.status='running' BEGIN
 INSERT INTO phases(run,stage,at) VALUES(new.id,'queued',new.started);
END;
CREATE TRIGGER IF NOT EXISTS phase_terminal AFTER UPDATE OF status ON agent_runs WHEN new.status IN ('cancelled','failed','partial','completed') AND old.status='running' BEGIN
 INSERT INTO phases(run,stage,at) VALUES(new.id,new.status,new.updated);
END;
CREATE TRIGGER IF NOT EXISTS validate_completion BEFORE UPDATE OF status ON agent_runs WHEN new.status IN ('partial','completed') AND coalesce((SELECT stage FROM phases WHERE run=new.id ORDER BY id DESC LIMIT 1),'')!='comparing' BEGIN
 SELECT RAISE(ABORT,'Invalid investigation transition');
END;
CREATE TRIGGER IF NOT EXISTS phase_review AFTER UPDATE OF status ON agent_runs WHEN new.status IN ('partial','completed') AND EXISTS(SELECT 1 FROM change_proposals WHERE run=new.id AND status='pending') BEGIN
 INSERT INTO execution_steps(run,at,title,detail) VALUES(new.id,new.updated,'Awaiting review','Corrections require a decision');
END;
CREATE TRIGGER IF NOT EXISTS review_start AFTER INSERT ON phases WHEN new.stage IN ('completed','partial') AND EXISTS(SELECT 1 FROM change_proposals WHERE run=new.run AND status='pending') BEGIN
 INSERT INTO phases(run,stage,at) VALUES(new.run,'awaiting review',new.at);
END;
CREATE TRIGGER IF NOT EXISTS finish_review AFTER UPDATE OF status ON change_proposals WHEN old.status='pending' AND new.status!='pending' AND NOT EXISTS(SELECT 1 FROM change_proposals WHERE run=new.run AND status='pending') BEGIN
 INSERT INTO phases(run,stage,at) SELECT id,status,unixepoch()*1000 FROM agent_runs WHERE id=new.run AND status IN ('completed','partial');
END;
CREATE TABLE IF NOT EXISTS snapshots(run TEXT PRIMARY KEY REFERENCES agent_runs,profile TEXT NOT NULL,items TEXT NOT NULL);
