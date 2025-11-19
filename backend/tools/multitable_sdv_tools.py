# tools/multitable_sdv_tools.py
"""
Multi-table SDV tools for synthetic data generation.
Uses SDV's MultiTableMetadata and HMASynthesizer for relational data.
"""

import logging
from typing import Dict, Any, List
import pandas as pd
from sdv.multi_table import HMASynthesizer
from sdv.metadata.multi_table import MultiTableMetadata
from tools.validation_tools import generate_validation_report
from tools.bias_tools import analyze_bias

logger = logging.getLogger(__name__)


def convert_relations_to_metadata(relations: Dict[str, Any], dataframes: Dict[str, pd.DataFrame]) -> MultiTableMetadata:
    """
    Convert relations JSON to SDV MultiTableMetadata.
    
    Args:
        relations: Relations dictionary with structure:
            {
                "tables": {
                    "patients": {
                        "primary_key": "patient_id"
                    },
                    "visits": {
                        "primary_key": "visit_id",
                        "foreign_keys": {
                            "patient_id": "patients.patient_id"
                        }
                    }
                }
            }
        dataframes: Dictionary mapping table names to DataFrames
        
    Returns:
        MultiTableMetadata object configured with relationships
    """
    metadata = MultiTableMetadata()
    
    # Add tables to metadata
    for table_name, table_info in relations.get("tables", {}).items():
        if table_name not in dataframes:
            logger.warning(f"Table {table_name} in relations but not in dataframes, skipping")
            continue
        
        df = dataframes[table_name]
        
        # Detect metadata from dataframe
        metadata.add_table(name=table_name, data=df)
        
        # Set primary key if specified
        primary_key = table_info.get("primary_key")
        if primary_key and primary_key in df.columns:
            metadata.set_primary_key(table_name=table_name, primary_key=primary_key)
        
        # Set foreign keys if specified
        foreign_keys = table_info.get("foreign_keys", {})
        for fk_col, ref in foreign_keys.items():
            if fk_col in df.columns:
                # Parse reference: "parent_table.parent_column"
                if "." in ref:
                    parent_table, parent_col = ref.split(".", 1)
                    metadata.add_relationship(
                        parent_table=parent_table,
                        child_table=table_name,
                        parent_primary_key=parent_col,
                        child_foreign_key=fk_col
                    )
    
    return metadata


def preprocess_multitable_dataframes(dataframes: Dict[str, pd.DataFrame]) -> Dict[str, pd.DataFrame]:
    """
    Preprocess all dataframes in a multi-table dataset.
    
    Args:
        dataframes: Dictionary mapping table names to DataFrames
        
    Returns:
        Dictionary of preprocessed DataFrames
    """
    from tools.sdv_tools import preprocess_dataframe
    
    preprocessed = {}
    for table_name, df in dataframes.items():
        try:
            preprocessed[table_name] = preprocess_dataframe(df)
            logger.info(f"Preprocessed {table_name}: {preprocessed[table_name].shape}")
        except Exception as e:
            logger.error(f"Failed to preprocess {table_name}: {e}")
            # Use original dataframe if preprocessing fails
            preprocessed[table_name] = df
    
    return preprocessed


def generate_multitable_synthetic(
    dataframes: Dict[str, pd.DataFrame],
    relations: Dict[str, Any],
    num_rows: Dict[str, int]
) -> Dict[str, Any]:
    """
    Generate synthetic data for multiple related tables using HMASynthesizer.
    
    Args:
        dataframes: Dictionary mapping table names to real DataFrames
        relations: Relations dictionary with PK/FK structure
        num_rows: Dictionary mapping table names to number of rows to generate
                  If a table is not specified, uses a default based on parent table
        
    Returns:
        Dictionary with:
        {
            "synthetic_tables": {
                "patients": df,
                "visits": df,
                ...
            },
            "validation": {...},
            "bias_report": {...},
            "model_used": "hma"
        }
    """
    try:
        logger.info(f"Starting multi-table synthetic generation for {len(dataframes)} tables")
        
        # Preprocess all dataframes
        preprocessed_dfs = preprocess_multitable_dataframes(dataframes)
        
        # Convert relations to SDV metadata
        metadata = convert_relations_to_metadata(relations, preprocessed_dfs)
        
        # Initialize HMASynthesizer
        synthesizer = HMASynthesizer(metadata)
        
        logger.info("Fitting HMASynthesizer on all tables...")
        synthesizer.fit(preprocessed_dfs)
        
        logger.info("Generating synthetic data...")
        # Generate synthetic data
        synthetic_tables = synthesizer.sample(num_rows=num_rows)
        
        logger.info(f"Generated synthetic data for {len(synthetic_tables)} tables")
        
        # Combine all real and synthetic dataframes for validation
        # For multi-table validation, we'll validate each table separately
        # and create a combined report
        
        all_real_dfs = {}
        all_synthetic_dfs = {}
        validation_reports = {}
        bias_reports = {}
        
        for table_name in synthetic_tables.keys():
            if table_name in preprocessed_dfs:
                real_df = preprocessed_dfs[table_name]
                synthetic_df = synthetic_tables[table_name]
                
                # Generate validation report for this table
                try:
                    validation_reports[table_name] = generate_validation_report(real_df, synthetic_df)
                except Exception as e:
                    logger.warning(f"Failed to generate validation for {table_name}: {e}")
                    validation_reports[table_name] = {}
                
                # Generate bias report for this table
                try:
                    bias_reports[table_name] = analyze_bias(real_df, synthetic_df)
                except Exception as e:
                    logger.warning(f"Failed to generate bias report for {table_name}: {e}")
                    bias_reports[table_name] = {}
        
        # Combine validation scores (average across tables)
        overall_quality_scores = [
            v.get("overall_quality_score", 0.0)
            for v in validation_reports.values()
            if isinstance(v, dict) and "overall_quality_score" in v
        ]
        overall_quality_score = sum(overall_quality_scores) / len(overall_quality_scores) if overall_quality_scores else 0.0
        
        # Combine bias risk scores (average across tables)
        overall_bias_risk_scores = [
            b.get("overall_bias_risk_score", 0.0)
            for b in bias_reports.values()
            if isinstance(b, dict) and "overall_bias_risk_score" in b
        ]
        overall_bias_risk_score = sum(overall_bias_risk_scores) / len(overall_bias_risk_scores) if overall_bias_risk_scores else 0.0
        
        logger.info(f"Multi-table generation complete. Overall quality: {overall_quality_score:.3f}, Bias risk: {overall_bias_risk_score:.3f}")
        
        return {
            "synthetic_tables": synthetic_tables,
            "validation": {
                "tables": validation_reports,
                "overall_quality_score": overall_quality_score
            },
            "bias_report": {
                "tables": bias_reports,
                "overall_bias_risk_score": overall_bias_risk_score
            },
            "model_used": "hma"
        }
        
    except Exception as e:
        logger.error(f"Error in generate_multitable_synthetic: {e}")
        raise

